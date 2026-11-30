import {
  CHAPTERS,
  TAS_SIAGA_CHECKLIST,
  type SimulationSnapshot,
} from '../simulation/timeline';
import { computeOverlayLayout, wrapTextLines } from './exportConfig';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export interface HudOverlayOptions {
  width: number;
  height: number;
  voiceLabel: string;
  clipElapsed: number;
  clipDuration: number;
}

export function drawExportHudOverlay(
  ctx: CanvasRenderingContext2D,
  snapshot: SimulationSnapshot,
  options: HudOverlayOptions
): void {
  const { width, height, voiceLabel, clipElapsed, clipDuration } = options;
  const layout = computeOverlayLayout(width, height);

  // Subtle top & bottom gradient scrims
  const topGrad = ctx.createLinearGradient(0, 0, 0, Math.round(height * 0.24));
  topGrad.addColorStop(0, 'rgba(6, 11, 18, 0.72)');
  topGrad.addColorStop(1, 'rgba(6, 11, 18, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, Math.round(height * 0.24));

  const botGrad = ctx.createLinearGradient(0, Math.round(height * 0.62), 0, height);
  botGrad.addColorStop(0, 'rgba(6, 11, 18, 0)');
  botGrad.addColorStop(1, 'rgba(6, 11, 18, 0.84)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, Math.round(height * 0.62), width, height - Math.round(height * 0.62));

  // 1. Top Situational HUD Card (Babak 1..8, Status, Phone Signal, Title, Elevation, Go-Bag)
  const top = layout.topCard;
  const topHeight = layout.isVertical ? 214 : Math.round(145 * (width >= 1800 ? 1.32 : 1));
  ctx.save();
  drawRoundedRect(ctx, top.x, top.y, top.width, topHeight, 16);
  ctx.fillStyle = 'rgba(10, 17, 26, 0.88)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle =
    snapshot.statusTone === 'safe'
      ? 'rgba(52, 211, 153, 0.45)'
      : snapshot.statusTone === 'critical'
        ? 'rgba(248, 113, 113, 0.45)'
        : 'rgba(255, 255, 255, 0.16)';
  ctx.stroke();

  const innerX = top.x + top.padding;
  const metaY = top.y + top.padding + layout.metaFontSize;

  ctx.font = `600 ${layout.metaFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#7dd3fc';
  const chapterMeta = `Babak ${snapshot.chapter.id} dari ${CHAPTERS.length}`;
  ctx.fillText(chapterMeta, innerX, metaY);

  const chapterMetaWidth = ctx.measureText(chapterMeta).width;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.fillText(' · ', innerX + chapterMetaWidth, metaY);
  const sepWidth = ctx.measureText(' · ').width;

  const statusColor =
    snapshot.statusTone === 'safe'
      ? '#6ee7b7'
      : snapshot.statusTone === 'warning'
        ? '#fcd34d'
        : '#f87171';
  ctx.fillStyle = statusColor;
  ctx.fillText(
    snapshot.statusText,
    innerX + chapterMetaWidth + sepWidth,
    metaY,
    top.width - top.padding * 2 - chapterMetaWidth - sepWidth
  );

  // Chapter Title
  const titleY = metaY + (layout.isVertical ? 48 : Math.round(36 * (width >= 1800 ? 1.32 : 1)));
  ctx.font = `700 ${layout.titleFontSize}px "Outfit", system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(snapshot.chapter.title, innerX, titleY, top.width - top.padding * 2);

  // Elevation + Signal + Go-Bag row
  const elevY = titleY + (layout.isVertical ? 44 : Math.round(30 * (width >= 1800 ? 1.32 : 1)));
  ctx.font = `600 ${Math.round(layout.metaFontSize * 0.92)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#fbbf24';
  const elevText = `+${snapshot.elevationMeters.toFixed(1)} m mdpl`;
  ctx.fillText(elevText, innerX, elevY);

  let cursorX = innerX + ctx.measureText(elevText).width + 14;
  ctx.fillStyle =
    snapshot.phoneSignal === 'NO SERVICE' || snapshot.phoneSignal === 'KOMUNIKASI LUMPUH'
      ? '#fca5a5'
      : '#7dd3fc';
  const sigText = `· ${snapshot.phoneSignal}`;
  ctx.fillText(sigText, cursorX, elevY);
  cursorX += ctx.measureText(sigText).width + 12;

  if (snapshot.goBagCollected && cursorX < top.x + top.width - 100) {
    ctx.font = `600 ${Math.round(layout.metaFontSize * 0.88)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('· Tas Siaga', cursorX, elevY);
  }
  ctx.restore();

  // 2. Educational Decision Highlight Card
  if (snapshot.activeDecision) {
    const dec = layout.decisionCard;
    const promptLines = wrapTextLines(snapshot.activeDecision.prompt, layout.maxDecisionChars);
    const correctOption = snapshot.activeDecision.options.find((o) => o.isCorrect);
    const lineH = Math.round(layout.metaFontSize * 1.35);
    const decH =
      dec.padding * 2 +
      promptLines.length * lineH +
      (correctOption ? lineH + 14 : 0);

    ctx.save();
    drawRoundedRect(ctx, dec.x, dec.y, dec.width, decH, 14);
    ctx.fillStyle = 'rgba(13, 22, 34, 0.92)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.stroke();

    ctx.font = `600 ${layout.metaFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#fcd34d';
    let textY = dec.y + dec.padding + layout.metaFontSize;
    for (const line of promptLines) {
      ctx.fillText(line, dec.x + dec.padding, textY);
      textY += lineH;
    }

    if (correctOption) {
      textY += 8;
      ctx.fillStyle = '#6ee7b7';
      ctx.font = `700 ${layout.metaFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(`Langkah Tepat: ${correctOption.label}`, dec.x + dec.padding, textY);
    }
    ctx.restore();
  }

  // 3. Indonesian Subtitle Card with Active Character Speaker Label
  if (snapshot.subtitle) {
    const sub = layout.subtitleCard;
    const subLines = wrapTextLines(snapshot.subtitle.text, layout.maxSubtitleChars);
    const lineH = Math.round(layout.subtitleFontSize * 1.36);
    const headerSize = Math.round(layout.metaFontSize * 0.88);
    const cardH = sub.padding * 2 + headerSize + 18 + subLines.length * lineH;

    ctx.save();
    drawRoundedRect(ctx, sub.x, sub.y, sub.width, cardH, 16);
    ctx.fillStyle = 'rgba(9, 15, 24, 0.92)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();

    ctx.textAlign = 'center';
    const centerX = sub.x + sub.width / 2;
    ctx.font = `700 ${headerSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = snapshot.subtitle.cueType === 'broadcast' ? '#fca5a5' : '#7dd3fc';
    ctx.fillText(
      `${snapshot.subtitle.speakerLabel} · ${voiceLabel} · ${formatDuration(clipElapsed)} / ${formatDuration(clipDuration)}`,
      centerX,
      sub.y + sub.padding + headerSize,
      sub.width - sub.padding * 2
    );

    ctx.font = `600 ${layout.subtitleFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    let lineY = sub.y + sub.padding + headerSize + 18 + layout.subtitleFontSize * 0.9;
    for (const line of subLines) {
      ctx.fillText(line, centerX, lineY);
      lineY += lineH;
    }
    ctx.restore();
  }

  // 4. Closing Fade & Tas Siaga Bencana End Card (last 4 seconds: 296..300s)
  if (snapshot.closingFade > 0.05) {
    ctx.save();
    ctx.fillStyle = `rgba(7, 13, 21, ${(snapshot.closingFade * 0.92).toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);

    if (snapshot.closingFade > 0.35) {
      ctx.globalAlpha = Math.min(1, (snapshot.closingFade - 0.35) / 0.5);
      ctx.textAlign = 'center';
      const titlePx = layout.isVertical ? 44 : 40;
      ctx.font = `800 ${titlePx}px "Outfit", system-ui, sans-serif`;
      ctx.fillStyle = '#fde047';
      ctx.fillText('KENALI ANCAMANNYA · SELAMATKAN NYAWANYA', width / 2, Math.round(height * 0.24), width * 0.88);

      const subPx = layout.isVertical ? 28 : 24;
      ctx.font = `700 ${subPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('Checklist Wajib Tas Siaga Bencana:', width / 2, Math.round(height * 0.32));

      ctx.textAlign = 'left';
      const listX = layout.isVertical ? Math.round(width * 0.1) : Math.round(width * 0.18);
      let listY = Math.round(height * 0.38);
      const itemPx = layout.isVertical ? 24 : 21;
      ctx.font = `600 ${itemPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      for (const entry of TAS_SIAGA_CHECKLIST) {
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText(`✓ ${entry.item}`, listX, listY, width * 0.8);
        listY += Math.round(itemPx * 1.75);
      }
    }
    ctx.restore();
  }

  // 5. Clean bottom progress hairline
  const ratio = Math.max(0, Math.min(1, clipElapsed / Math.max(0.01, clipDuration)));
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, layout.progressY, width, 6);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, layout.progressY, Math.round(width * ratio), 6);
  ctx.restore();
}
