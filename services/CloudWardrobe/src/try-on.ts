import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer, type IncomingMessage } from 'node:http';

const apiKey = process.env.DASHSCOPE_API_KEY?.trim();
const defaultBaseUrl = 'https://dashscope.aliyuncs.com/api/v1';
const modelBaseUrl = process.env.DASHSCOPE_BASE_URL?.trim().replace(/\/+$/, '') || defaultBaseUrl;
if (!/^https:\/\/(?:dashscope\.aliyuncs\.com|[a-z0-9-]+\.cn-beijing\.maas\.aliyuncs\.com)\/api\/v1$/i.test(modelBaseUrl)) {
  throw new Error('DASHSCOPE_BASE_URL 必须是华北 2（北京）的 DashScope 原生 API 地址，以 /api/v1 结尾。');
}
const model = 'qwen-image-2.0-pro';
const port = Number(process.env.TRY_ON_PORT ?? 8787);
const host = process.env.TRY_ON_HOST ?? '127.0.0.1';
const webOrigin = process.env.TRY_ON_WEB_ORIGIN ?? 'http://localhost:19006';
const maxBodyBytes = 24 * 1024 * 1024;
const imagePattern = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;
let generating = false;

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function readBody(request: IncomingMessage, limit = maxBodyBytes) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) throw new RequestError(413, '照片太大，请选择较小的照片。');
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, '请求格式有误。');
  }

}

async function readImages(request: IncomingMessage) {
  const { personImage, garmentImage, garments } = (await readBody(request)) ?? {};
  const maxGarments = Object.keys(garmentLabels).length;
  const references: unknown = garments ?? [{ category: 'top', image: garmentImage }];
  if (!Array.isArray(references) || references.length < 1 || references.length > maxGarments) {
    throw new RequestError(400, `请选择 1 至 ${maxGarments} 件衣物。`);
  }
  const categories = new Set<string>();
  const items = references.map((item) => {
    const category: unknown = item?.category;
    if (typeof category !== 'string' || !Object.hasOwn(garmentLabels, category) || categories.has(category)) {
      throw new RequestError(400, '搭配中的衣物类型无效或重复。');
    }
    categories.add(category);
    const name = typeof item.name === 'string'
      ? item.name.slice(0, 80).replace(/[^\p{L}\p{M}\p{N} ·_-]/gu, ' ').replace(/ +/g, ' ').trim()
      : '';
    return { category: category as keyof typeof garmentLabels, image: validateImage(item.image), name };
  });
  return { person: validateImage(personImage), items };
}

const garmentLabels = { top: '上衣', outerwear: '外套', bottom: '裤子', shoes: '鞋子' } as const;

function validateImage(value: unknown): string {
  if (typeof value !== 'string' || !imagePattern.test(value)) {
    throw new RequestError(400, '请选择 JPG、PNG 或 WebP 照片。');
  }
  return value;
}

interface FailureTrace {
  stage: string;
  upstreamStatus?: number;
  code?: string;
  requestId?: string;
}

function logField(value: unknown) {
  return typeof value === 'string' && /^[a-z0-9_.:-]{1,128}$/i.test(value) ? value : undefined;
}

function enterStage(trace: FailureTrace, stage: string) {
  trace.stage = stage;
  trace.upstreamStatus = undefined;
  trace.code = undefined;
  trace.requestId = undefined;
}

interface DashScopeResponse {
  code?: string;
  request_id?: string;
}

interface ImageEditResponse extends DashScopeResponse {
  output?: { choices?: Array<{ message?: { content?: Array<{ image?: string; text?: string }> } }> };
}

async function generateTryOn(images: Awaited<ReturnType<typeof readImages>>, signal: AbortSignal, trace: FailureTrace) {
  const { person, items } = images;
  const [tops, bottoms] = [
    items.filter(({ category }) => category === 'top' || category === 'outerwear'),
    items.filter(({ category }) => category === 'bottom' || category === 'shoes'),
  ];
  tops.sort((a, b) => Number(a.category === 'outerwear') - Number(b.category === 'outerwear'));
  bottoms.sort((a, b) => Number(a.category === 'shoes') - Number(b.category === 'shoes'));
  const groups = items.length > 2 ? [tops, bottoms] : items.map((item) => [item]);

  enterStage(trace, 'prepare-references');
  const references = await Promise.all(groups.map(async (group, index) => {
    const labels = group.map(({ category, name }) =>
      name && name !== garmentLabels[category] ? `${garmentLabels[category]}（衣橱名称：${name}）` : garmentLabels[category],
    );
    return group.length === 1
      ? { image: group[0].image, description: `第 ${index + 1} 张图是参考${labels[0]}` }
      : {
        image: await createGarmentSheet(group.map(({ image }) => image)),
        description: `第 ${index + 1} 张图是两件独立衣物，左侧是参考${labels[0]}，右侧是参考${labels[1]}`,
      };
  }));

  const layering = tops.length === 2
    ? '必须让人物穿上参考外套，外套的衣身和袖子清楚可见。参考上衣作为内搭，在领口或自然敞开的门襟处露出。'
    : '';
  const prompt = `${references.map(({ description }) => description).join('；')}。以最后一张人物照片为底图，把对应部位换成所有参考衣物，每件都要穿在同一人身上。${layering}保留人物的脸、体型、姿势、背景、画面比例和未指定的衣物。衣橱名称只用于辅助辨认款式，以对应衣物参考图为准。保留参考衣物的版型、长度、覆盖范围、颜色、图案和细节。裤脚按参考款式落在人体相应位置，保留应露出的腿部或脚踝，勿沿用人物底图的裤长。袖口、衣摆和鞋口也按参考款式落在人体相应位置，保留应露出的手臂或腿部。输出一张完整自然的试穿照片，不要输出拼图或分屏。`;
  enterStage(trace, `edit-${items.map(({ category }) => category).join('-')}`);
  const result = await callVision({
    model,
    input: {
      messages: [{
        role: 'user',
        content: [
          ...references.map(({ image }) => ({ image })),
          { image: person },
          { text: prompt },
        ],
      }],
    },
    parameters: { n: 1, prompt_extend: false },
  }, signal, trace);
  const image = result.output?.choices?.[0]?.message?.content?.find(
    (part) => typeof part.image === 'string' && /^https:\/\//i.test(part.image)
  )?.image;
  if (!image) throw new RequestError(502, '百炼未返回上身预览图片。');
  return image;
}

async function createGarmentSheet(images: string[]) {
  const tileSize = 768;
  const gap = 32;
  const background = '#ffffff';
  try {
    const tiles = await Promise.all(images.map((image) =>
      sharp(Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'), { limitInputPixels: 40_000_000 })
        .rotate()
        .resize(tileSize, tileSize, { fit: 'contain', background })
        .flatten({ background })
        .png()
        .toBuffer(),
    ));
    const sheet = await sharp({
      create: { width: tileSize * 2 + gap, height: tileSize, channels: 3, background },
    })
      .composite(tiles.map((input, index) => ({ input, top: 0, left: index * (tileSize + gap) })))
      .jpeg({ quality: 90 })
      .toBuffer();
    return `data:image/jpeg;base64,${sheet.toString('base64')}`;
  } catch {
    throw new RequestError(400, '无法读取搭配中的衣物照片，请更换照片后重试。');
  }
}

async function callVision(body: object, signal: AbortSignal, trace: FailureTrace) {
  const response = await fetch(`${modelBaseUrl}/services/aigc/multimodal-generation/generation`, {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  trace.upstreamStatus = response.status;
  trace.requestId = logField(response.headers.get('x-request-id'));
  const result = await response.json().catch(() => null) as ImageEditResponse | null;
  trace.code = logField(result?.code);
  trace.requestId = logField(result?.request_id) ?? trace.requestId;
  if (response.status === 401 || response.status === 403) {
    throw new RequestError(502, '百炼鉴权失败，请检查华北 2（北京）的 API Key 和模型权限。');
  }
  if (response.status === 429) throw new RequestError(429, '百炼调用频率过高，请稍后重试。');
  if (response.status === 404 && modelBaseUrl === defaultBaseUrl) {
    throw new RequestError(502, '百炼模型接口返回 404，请确认模型可用，并在服务端设置业务空间的 DASHSCOPE_BASE_URL。');
  }
  if (!response.ok || !result || result.code) {
    throw new RequestError(502, '百炼请求失败，请检查模型额度和照片格式。');
  }
  return result;
}

const recognitionColors = ['黑', '白', '蓝', '灰', '米', '红', '绿', '黄', '棕', '紫', '粉', '橙', '多色'];

async function recognizeClothing(request: IncomingMessage, signal: AbortSignal, trace: FailureTrace) {
  const image = validateImage((await readBody(request))?.image);
  enterStage(trace, 'recognize-clothing');
  const result = await callVision({
    model: 'qwen3.6-flash',
    parameters: { enable_thinking: false },
    input: {
      messages: [{
        role: 'user',
        content: [
          { image },
          { text: `识别图中最主要的一件衣物，忽略背景、包装和小面积印花。只返回 JSON 对象，字段为 name、category、color。name 为简短中文名称，不猜测品牌。category 只能为 top（上衣）、bottom（裤子）、shoes（鞋子）、outerwear（外套）、accessory（配饰）。color 只能为 ${recognitionColors.join('、')}。不确定的字段用 null，无法确定主体时三个字段均为 null。` },
        ],
      }],
    },
  }, signal, trace);

  const content = result.output?.choices?.[0]?.message?.content;
  const output = content?.map(({ text }) => text ?? '').join('').trim();
  let draft;
  try {
    draft = JSON.parse(output?.replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi, '') ?? '');
  } catch {
    throw new RequestError(502, '百炼未返回有效的衣物识别结果。');
  }
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    throw new RequestError(502, '百炼未返回有效的衣物识别结果。');
  }
  const { name, category, color } = draft;
  return {
    name: typeof name === 'string' ? name.trim().slice(0, 40) || null : null,
    category: typeof category === 'string' && (category === 'accessory' || Object.hasOwn(garmentLabels, category)) ? category : null,
    color: typeof color === 'string' && recognitionColors.includes(color) ? color : null,
  };
}

async function saveFeedback(request: IncomingMessage) {
  const { category, content, contact, image } = (await readBody(request, 6 * 1024 * 1024)) ?? {};
  if (typeof category !== 'string' || !category.trim() || category.length > 40 ||
      typeof content !== 'string' || content.trim().length < 10 || content.length > 2000 ||
      (contact !== undefined && (typeof contact !== 'string' || contact.length > 128))) {
    throw new RequestError(400, '请检查反馈类型、内容及联系方式。');
  }
  const attachment = image == null ? null : validateImage(image);
  const id = randomUUID();
  const directory = process.env.FEEDBACK_DATA_DIR || 'data/feedback';
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(join(directory, `${id}.json`), JSON.stringify({
    id, category, content: content.trim(), contact: contact?.trim() || null, attachment,
    createdAt: new Date().toISOString(),
  }), { flag: 'wx', mode: 0o600 });
  return { id };
}

createServer({ requestTimeout: 30_000 }, async (request, response) => {
  const send = (status: number, body: object) => {
    response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(body));
  };
  const recognizing = request.url === '/recognize-clothing';
  const feedback = request.url === '/feedback';
  if (!feedback && !recognizing && request.url !== '/try-on') return send(404, { error: '接口不存在。' });

  const origin = request.headers.origin;
  if (origin && origin !== webOrigin) return send(403, { error: '当前页面来源未配置。' });
  if (origin) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
  }
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    }).end();
    return;
  }

  if (request.method !== 'POST') return send(405, { error: '请求方式有误。' });
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    return send(415, { error: '请求格式有误。' });
  }
  if (feedback) {
    try {
      send(201, await saveFeedback(request));
    } catch (error) {
      if (response.destroyed) return;
      if (error instanceof RequestError) send(error.status, { error: error.message });
      else send(500, { error: '暂时无法保存反馈，请稍后重试。' });
    }
    return;
  }
  if (!apiKey) return send(503, { error: '服务尚未配置阿里云百炼密钥（DASHSCOPE_API_KEY）。' });
  if (generating) return send(429, { error: '正在处理另一张照片，请稍后重试。' });

  generating = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), recognizing ? 25_000 : 120_000);
  response.on('close', () => controller.abort());
  const trace: FailureTrace = { stage: 'read-input' };
  try {
    if (recognizing) {
      send(200, await recognizeClothing(request, controller.signal, trace));
      return;
    }
    const images = await readImages(request);
    const imageUri = await generateTryOn(images, controller.signal, trace);
    send(200, { imageUri });
  } catch (error) {
    console.error(recognizing ? '[recognize-clothing] 失败' : '[try-on] 失败', JSON.stringify({
      stage: trace.stage,
      upstreamStatus: trace.upstreamStatus ?? null,
      code: trace.code ?? null,
      requestId: trace.requestId ?? null,
    }));
    if (response.destroyed) return;
    if (error instanceof RequestError) send(error.status, { error: error.message });
    else if (controller.signal.aborted) send(504, { error: recognizing ? '识别超时，请稍后重试。' : '生成超时，请稍后重试。' });
    else send(502, { error: recognizing ? '无法连接识别服务，请稍后重试。' : '无法连接试穿服务，请稍后重试。' });
  } finally {
    clearTimeout(timeout);
    controller.abort();
    generating = false;
  }
}).listen(port, host, () => console.log(`Try-on API listening on http://${host}:${port}`));
