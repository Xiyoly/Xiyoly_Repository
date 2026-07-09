const form = document.querySelector('#requirementsForm');
const summary = document.querySelector('#requirementSummary');
const fileInput = document.querySelector('#fileInput');
const sourceCanvas = document.querySelector('#sourceCanvas');
const emptyState = document.querySelector('#emptyState');
const splitButton = document.querySelector('#splitButton');
const layersEl = document.querySelector('#layers');
const downloadAll = document.querySelector('#downloadAll');
const layerCount = document.querySelector('#layerCount');
const layerCountValue = document.querySelector('#layerCountValue');
const tolerance = document.querySelector('#tolerance');
const toleranceValue = document.querySelector('#toleranceValue');
const splitMode = document.querySelector('#splitMode');
let imageName = 'layersplit';
let generatedLayers = [];

function updateRequirementSummary(){
  const data = Object.fromEntries(new FormData(form).entries());
  summary.textContent = `目标：${data.goal}\n输入：${data.input}\n方式：${data.mode}\n导出：${data.export}\n隐私：${data.privacy}\n精度：${data.quality}\n\n建议 MVP：先做纯前端 PNG/JPG/GIF 首帧处理，输出透明 PNG 图层；后续再增加 AI 语义分割、ZIP/PSD 导出和批处理。`;
}
form.addEventListener('input', updateRequirementSummary);
updateRequirementSummary();

[layerCount, tolerance].forEach(input => input.addEventListener('input', () => {
  layerCountValue.textContent = layerCount.value;
  toleranceValue.textContent = tolerance.value;
}));

fileInput.addEventListener('change', event => {
  const file = event.target.files?.[0];
  if(!file) return;
  imageName = file.name.replace(/\.[^.]+$/, '') || 'layersplit';
  const img = new Image();
  img.onload = () => {
    const maxWidth = 1100;
    const scale = Math.min(1, maxWidth / img.width);
    sourceCanvas.width = Math.round(img.width * scale);
    sourceCanvas.height = Math.round(img.height * scale);
    sourceCanvas.getContext('2d').drawImage(img, 0, 0, sourceCanvas.width, sourceCanvas.height);
    emptyState.style.display = 'none';
    splitButton.disabled = false;
    layersEl.innerHTML = '';
    downloadAll.disabled = true;
  };
  img.src = URL.createObjectURL(file);
});

splitButton.addEventListener('click', splitImage);
downloadAll.addEventListener('click', () => generatedLayers.forEach(({link}) => link.click()));

function splitImage(){
  const ctx = sourceCanvas.getContext('2d');
  const {width, height} = sourceCanvas;
  const source = ctx.getImageData(0, 0, width, height);
  const count = Number(layerCount.value);
  generatedLayers = [];
  layersEl.innerHTML = '';
  for(let i = 0; i < count; i++){
    const layer = ctx.createImageData(width, height);
    for(let p = 0; p < source.data.length; p += 4){
      const r = source.data[p], g = source.data[p+1], b = source.data[p+2], a = source.data[p+3];
      const bucket = getBucket(r, g, b, a, count, splitMode.value);
      const edge = Math.abs(bucket - i) * Number(tolerance.value);
      if(bucket === i || edge < 12){
        layer.data[p] = r; layer.data[p+1] = g; layer.data[p+2] = b;
        layer.data[p+3] = bucket === i ? a : Math.max(0, a - edge);
      }
    }
    renderLayer(layer, width, height, i + 1);
  }
  downloadAll.disabled = generatedLayers.length === 0;
}

function getBucket(r, g, b, a, count, mode){
  if(mode === 'alpha') return Math.min(count - 1, Math.floor((a / 256) * count));
  const brightness = (r * .299 + g * .587 + b * .114) / 255;
  if(mode === 'brightness') return Math.min(count - 1, Math.floor(brightness * count));
  const hue = rgbToHue(r, g, b);
  return Math.min(count - 1, Math.floor((hue / 360) * count));
}

function rgbToHue(r, g, b){
  r/=255; g/=255; b/=255;
  const max = Math.max(r,g,b), min = Math.min(r,g,b), d = max - min;
  if(d === 0) return 0;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function renderLayer(imageData, width, height, index){
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  canvas.getContext('2d').putImageData(imageData, 0, 0);
  const url = canvas.toDataURL('image/png');
  const card = document.createElement('article');
  card.className = 'layer-card';
  const title = document.createElement('strong');
  title.textContent = `图层 ${index}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = `${imageName}-layer-${index}.png`;
  link.textContent = '下载 PNG';
  card.append(title, canvas, link);
  layersEl.append(card);
  generatedLayers.push({canvas, link});
}
