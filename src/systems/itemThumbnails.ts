/**
 * Procedural high-detail item image generator.
 * Produces cached PNG data URLs so Inventory cards, Shop shelves, Item Details,
 * and Collection/Purchase Notifications share the exact same visual illustration.
 */
const cache = new Map<string, string>();

function makeCtx(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  return [c, c.getContext('2d')!];
}

function drawBackdrop(ctx: CanvasRenderingContext2D, accent: string): void {
  const bg = ctx.createRadialGradient(80, 68, 10, 80, 80, 92);
  bg.addColorStop(0, accent);
  bg.addColorStop(1, '#14110e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 160);

  ctx.strokeStyle = 'rgba(245, 240, 232, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 152, 152);
}

function drawHoodie(
  ctx: CanvasRenderingContext2D,
  mainColor: string,
  trimColor: string,
  quilted: boolean,
): void {
  ctx.fillStyle = trimColor;
  ctx.beginPath();
  ctx.ellipse(80, 38, 28, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.moveTo(46, 50);
  ctx.lineTo(22, 102);
  ctx.lineTo(36, 110);
  ctx.lineTo(54, 72);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(114, 50);
  ctx.lineTo(138, 102);
  ctx.lineTo(124, 110);
  ctx.lineTo(106, 72);
  ctx.closePath();
  ctx.fill();

  const grad = ctx.createLinearGradient(44, 42, 116, 128);
  grad.addColorStop(0, mainColor);
  grad.addColorStop(0.55, mainColor);
  grad.addColorStop(1, '#0d0e10');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(46, 48);
  ctx.quadraticCurveTo(80, 38, 114, 48);
  ctx.lineTo(110, 126);
  ctx.lineTo(50, 126);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = quilted ? 'rgba(212, 163, 89, 0.35)' : 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1.5;
  for (let y = 66; y <= 106; y += 16) {
    ctx.beginPath();
    ctx.moveTo(54, y);
    ctx.quadraticCurveTo(80, y + 5, 106, y);
    ctx.stroke();
  }

  ctx.fillStyle = trimColor;
  ctx.fillRect(50, 118, 60, 10);
  ctx.fillRect(21, 102, 15, 8);
  ctx.fillRect(124, 102, 15, 8);

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.moveTo(60, 96);
  ctx.lineTo(100, 96);
  ctx.lineTo(103, 114);
  ctx.lineTo(57, 114);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#d4cbbd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(73, 52);
  ctx.lineTo(71, 76);
  ctx.moveTo(87, 52);
  ctx.lineTo(89, 76);
  ctx.stroke();
}

function drawGuardianHoodie(ctx: CanvasRenderingContext2D): void {
  drawHoodie(ctx, '#12151d', '#0b0d12', false);

  // Subtle cyan aura behind shoulders
  const aura = ctx.createRadialGradient(80, 66, 8, 80, 66, 56);
  aura.addColorStop(0, 'rgba(46, 232, 255, 0.25)');
  aura.addColorStop(1, 'rgba(46, 232, 255, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(16, 20, 128, 115);

  // Glowing cyan shoulder & sleeve trim lines
  ctx.strokeStyle = '#3de8ff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(47, 50);
  ctx.lineTo(25, 99);
  ctx.moveTo(113, 50);
  ctx.lineTo(135, 99);
  ctx.moveTo(50, 117);
  ctx.lineTo(110, 117);
  ctx.stroke();

  // Silver collar clasp & zipper
  ctx.strokeStyle = '#b4c5d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(80, 50);
  ctx.lineTo(80, 117);
  ctx.stroke();

  // Glowing Guardian sigil
  ctx.strokeStyle = '#5ef2ff';
  ctx.fillStyle = 'rgba(61, 232, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(80, 63);
  ctx.lineTo(90, 74);
  ctx.lineTo(80, 90);
  ctx.lineTo(70, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawGuardianHunterHoodie(ctx: CanvasRenderingContext2D): void {
  drawHoodie(ctx, '#0f121a', '#090b10', false);

  // Electric blue aura
  const aura = ctx.createRadialGradient(80, 68, 8, 80, 68, 58);
  aura.addColorStop(0, 'rgba(56, 178, 255, 0.34)');
  aura.addColorStop(1, 'rgba(43, 130, 246, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(14, 18, 132, 118);

  // Bright blue energy shoulder, sleeve & hem lines
  ctx.strokeStyle = '#4ec4ff';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(47, 50);
  ctx.lineTo(25, 99);
  ctx.moveTo(113, 50);
  ctx.lineTo(135, 99);
  ctx.moveTo(50, 117);
  ctx.lineTo(110, 117);
  ctx.moveTo(54, 56);
  ctx.lineTo(80, 68);
  ctx.lineTo(106, 56);
  ctx.stroke();

  // Silver zipper & collar clasps
  ctx.strokeStyle = '#d4e0ee';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(80, 50);
  ctx.lineTo(80, 117);
  ctx.stroke();

  ctx.fillStyle = '#d4e0ee';
  ctx.fillRect(67, 50, 7, 4);
  ctx.fillRect(86, 50, 7, 4);

  // Glowing Guardian symbol
  ctx.strokeStyle = '#7cd8ff';
  ctx.fillStyle = 'rgba(53, 168, 255, 0.32)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(80, 78, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8ee4ff';
  ctx.beginPath();
  ctx.moveTo(80, 69);
  ctx.lineTo(86, 78);
  ctx.lineTo(80, 87);
  ctx.lineTo(74, 78);
  ctx.closePath();
  ctx.fill();

  // Subtle electric lightning spark accents
  ctx.strokeStyle = '#9be8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(30, 54);
  ctx.lineTo(36, 61);
  ctx.lineTo(31, 66);
  ctx.lineTo(38, 74);
  ctx.moveTo(130, 54);
  ctx.lineTo(124, 61);
  ctx.lineTo(129, 66);
  ctx.lineTo(122, 74);
  ctx.stroke();
}

function drawGuardianSlayerSword(ctx: CanvasRenderingContext2D): void {
  const aura = ctx.createRadialGradient(80, 72, 6, 80, 72, 62);
  aura.addColorStop(0, 'rgba(62, 184, 255, 0.4)');
  aura.addColorStop(1, 'rgba(43, 138, 255, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(8, 8, 144, 144);

  drawSword(ctx, '#47b8ff', '#101520', '#d0dceb', false);

  // Overlay luminous blue energy blade core & edge glow along 45deg blade axis
  ctx.save();
  ctx.translate(80, 80);
  ctx.rotate(Math.PI * 0.25);

  ctx.strokeStyle = '#7ce0ff';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(0, -56);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(72, 196, 255, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 8);
  ctx.lineTo(-4, -42);
  ctx.lineTo(0, -58);
  ctx.lineTo(4, -42);
  ctx.lineTo(6, 8);
  ctx.stroke();

  ctx.fillStyle = '#7ce0ff';
  ctx.beginPath();
  ctx.arc(0, 17.5, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProHoodie(ctx: CanvasRenderingContext2D): void {
  drawHoodie(ctx, '#161114', '#2c140e', false);

  const aura = ctx.createRadialGradient(80, 72, 10, 80, 72, 60);
  aura.addColorStop(0, 'rgba(255, 115, 29, 0.38)');
  aura.addColorStop(0.6, 'rgba(255, 58, 12, 0.16)');
  aura.addColorStop(1, 'rgba(255, 46, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(10, 14, 140, 130);

  ctx.strokeStyle = '#ff7b29';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(47, 50);
  ctx.lineTo(25, 99);
  ctx.moveTo(113, 50);
  ctx.lineTo(135, 99);
  ctx.moveTo(50, 117);
  ctx.lineTo(110, 117);
  ctx.stroke();

  ctx.strokeStyle = '#ffbe55';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(80, 50);
  ctx.lineTo(80, 117);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 102, 24, 0.36)';
  ctx.strokeStyle = '#ffb84d';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(80, 62);
  ctx.lineTo(90, 75);
  ctx.lineTo(80, 91);
  ctx.lineTo(70, 75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawBrooksSword(ctx: CanvasRenderingContext2D): void {
  const aura = ctx.createRadialGradient(80, 72, 6, 80, 72, 64);
  aura.addColorStop(0, 'rgba(255, 120, 24, 0.48)');
  aura.addColorStop(0.6, 'rgba(255, 42, 0, 0.22)');
  aura.addColorStop(1, 'rgba(255, 30, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(6, 6, 148, 148);

  drawSword(ctx, '#ff7729', '#241312', '#d46b27', false);

  ctx.save();
  ctx.translate(80, 80);
  ctx.rotate(Math.PI * 0.25);

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(0, -56);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 92, 16, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, 8);
  ctx.quadraticCurveTo(-11, -18, -5, -42);
  ctx.lineTo(0, -61);
  ctx.lineTo(5, -42);
  ctx.quadraticCurveTo(11, -18, 7, 8);
  ctx.stroke();

  ctx.fillStyle = '#ff9a2e';
  for (const [ex, ey] of [
    [-11, -12],
    [12, -26],
    [-9, -38],
    [9, -48],
  ]) {
    ctx.beginPath();
    ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGuardianCrown(ctx: CanvasRenderingContext2D): void {
  // Subtle azure aura
  const aura = ctx.createRadialGradient(80, 82, 8, 80, 82, 62);
  aura.addColorStop(0, 'rgba(46, 232, 255, 0.32)');
  aura.addColorStop(1, 'rgba(46, 232, 255, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 160, 160);

  // Crown base
  const metalGrad = ctx.createLinearGradient(34, 48, 126, 120);
  metalGrad.addColorStop(0, '#c6d2e0');
  metalGrad.addColorStop(0.5, '#596779');
  metalGrad.addColorStop(1, '#262d38');
  ctx.fillStyle = metalGrad;

  ctx.beginPath();
  ctx.moveTo(34, 110);
  ctx.lineTo(28, 62);
  ctx.lineTo(52, 80);
  ctx.lineTo(66, 46);
  ctx.lineTo(80, 72);
  ctx.lineTo(94, 46);
  ctx.lineTo(108, 80);
  ctx.lineTo(132, 62);
  ctx.lineTo(126, 110);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#3de8ff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(35, 102);
  ctx.lineTo(125, 102);
  ctx.stroke();

  // Central cyan Guardian gem
  ctx.fillStyle = '#5ef2ff';
  ctx.beginPath();
  ctx.moveTo(80, 76);
  ctx.lineTo(89, 88);
  ctx.lineTo(80, 99);
  ctx.lineTo(71, 88);
  ctx.closePath();
  ctx.fill();
}

function drawShirt(
  ctx: CanvasRenderingContext2D,
  mainColor: string,
  collarColor: string,
): void {
  // Sleeves
  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.moveTo(46, 44);
  ctx.lineTo(24, 80);
  ctx.lineTo(38, 90);
  ctx.lineTo(52, 68);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(114, 44);
  ctx.lineTo(136, 80);
  ctx.lineTo(122, 90);
  ctx.lineTo(108, 68);
  ctx.closePath();
  ctx.fill();

  // Shirt torso
  const g = ctx.createLinearGradient(50, 40, 110, 128);
  g.addColorStop(0, mainColor);
  g.addColorStop(1, '#1b1916');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(46, 44);
  ctx.lineTo(66, 36);
  ctx.lineTo(94, 36);
  ctx.lineTo(114, 44);
  ctx.lineTo(108, 126);
  ctx.lineTo(52, 126);
  ctx.closePath();
  ctx.fill();

  // Collar V + buttons
  ctx.fillStyle = collarColor;
  ctx.beginPath();
  ctx.moveTo(64, 36);
  ctx.lineTo(80, 56);
  ctx.lineTo(96, 36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  for (let y = 62; y <= 104; y += 14) {
    ctx.beginPath();
    ctx.arc(80, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPants(
  ctx: CanvasRenderingContext2D,
  mainColor: string,
  beltColor: string,
): void {
  // Waistband
  ctx.fillStyle = beltColor;
  ctx.fillRect(46, 28, 68, 11);

  // Left & Right legs
  const g = ctx.createLinearGradient(46, 38, 114, 134);
  g.addColorStop(0, mainColor);
  g.addColorStop(1, '#121110');
  ctx.fillStyle = g;

  ctx.beginPath();
  ctx.moveTo(46, 38);
  ctx.lineTo(114, 38);
  ctx.lineTo(118, 134);
  ctx.lineTo(88, 134);
  ctx.lineTo(80, 74);
  ctx.lineTo(72, 134);
  ctx.lineTo(42, 134);
  ctx.closePath();
  ctx.fill();

  // Pocket seams
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(50, 48);
  ctx.quadraticCurveTo(56, 60, 48, 68);
  ctx.moveTo(110, 48);
  ctx.quadraticCurveTo(104, 60, 112, 68);
  ctx.stroke();
}

function drawShoes(
  ctx: CanvasRenderingContext2D,
  upperColor: string,
  soleColor: string,
  accentColor: string,
): void {
  // Back shoe
  ctx.save();
  ctx.translate(-8, -10);
  ctx.fillStyle = upperColor;
  ctx.beginPath();
  ctx.moveTo(46, 54);
  ctx.lineTo(76, 54);
  ctx.lineTo(84, 86);
  ctx.lineTo(124, 96);
  ctx.quadraticCurveTo(132, 108, 118, 112);
  ctx.lineTo(44, 112);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = soleColor;
  ctx.fillRect(43, 110, 82, 8);
  ctx.restore();

  // Front shoe
  ctx.save();
  ctx.translate(4, 12);
  ctx.fillStyle = upperColor;
  ctx.beginPath();
  ctx.moveTo(42, 54);
  ctx.lineTo(74, 54);
  ctx.lineTo(82, 86);
  ctx.lineTo(124, 96);
  ctx.quadraticCurveTo(132, 108, 118, 112);
  ctx.lineTo(40, 112);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.fillRect(42, 56, 32, 8);
  ctx.fillStyle = soleColor;
  ctx.fillRect(39, 110, 86, 9);
  ctx.restore();
}

function drawSword(
  ctx: CanvasRenderingContext2D,
  bladeLight: string,
  bladeDark: string,
  guardColor: string,
  curved: boolean,
): void {
  ctx.save();
  ctx.translate(80, 80);
  ctx.rotate(Math.PI * 0.25);

  const bladeGrad = ctx.createLinearGradient(-8, -68, 8, 22);
  bladeGrad.addColorStop(0, '#ffffff');
  bladeGrad.addColorStop(0.4, bladeLight);
  bladeGrad.addColorStop(1, bladeDark);
  ctx.fillStyle = bladeGrad;

  ctx.beginPath();
  if (curved) {
    ctx.moveTo(-5, 16);
    ctx.quadraticCurveTo(-11, -24, 0, -68);
    ctx.quadraticCurveTo(4, -22, 6, 16);
  } else {
    ctx.moveTo(-6, 16);
    ctx.lineTo(-5, -52);
    ctx.lineTo(0, -68);
    ctx.lineTo(5, -52);
    ctx.lineTo(6, 16);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(20, 24, 28, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -46);
  ctx.stroke();

  ctx.fillStyle = guardColor;
  ctx.beginPath();
  ctx.roundRect(-20, 14, 40, 7, 3);
  ctx.fill();

  ctx.fillStyle = '#4b301f';
  ctx.fillRect(-4, 21, 8, 26);
  ctx.strokeStyle = '#24160d';
  ctx.lineWidth = 1.5;
  for (let y = 26; y <= 42; y += 5) {
    ctx.beginPath();
    ctx.moveTo(-4, y);
    ctx.lineTo(4, y);
    ctx.stroke();
  }

  ctx.fillStyle = guardColor;
  ctx.beginPath();
  ctx.arc(0, 51, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFoodPlate(
  ctx: CanvasRenderingContext2D,
  kind: 'shawarma' | 'kebab' | 'falafel' | 'kunafa' | 'tea' | 'qamar',
): void {
  if (kind === 'tea' || kind === 'qamar') {
    const isTea = kind === 'tea';
    // Saucer
    ctx.fillStyle = '#d4cbb8';
    ctx.beginPath();
    ctx.ellipse(80, 122, 42, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glass / Cup
    ctx.fillStyle = isTea ? 'rgba(215, 240, 235, 0.28)' : 'rgba(255, 235, 200, 0.25)';
    ctx.beginPath();
    ctx.moveTo(56, 52);
    ctx.lineTo(104, 52);
    ctx.lineTo(96, 118);
    ctx.lineTo(64, 118);
    ctx.closePath();
    ctx.fill();

    // Liquid
    ctx.fillStyle = isTea ? '#b54c1e' : '#e68c28';
    ctx.beginPath();
    ctx.moveTo(58, 66);
    ctx.lineTo(102, 66);
    ctx.lineTo(95, 115);
    ctx.lineTo(65, 115);
    ctx.closePath();
    ctx.fill();

    // Mint leaf or apricot highlight
    ctx.fillStyle = isTea ? '#50a65a' : '#ffd275';
    ctx.beginPath();
    ctx.ellipse(76, 64, 9, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Ceramic plate
  ctx.fillStyle = '#ddd4c4';
  ctx.beginPath();
  ctx.ellipse(80, 96, 54, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c4b8a4';
  ctx.beginPath();
  ctx.ellipse(80, 96, 42, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'shawarma') {
    ctx.save();
    ctx.translate(80, 90);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#e0be83';
    ctx.beginPath();
    ctx.roundRect(-36, -15, 72, 30, 12);
    ctx.fill();
    ctx.strokeStyle = '#9b6b34';
    ctx.lineWidth = 3;
    for (let x = -22; x <= 22; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, -12);
      ctx.lineTo(x + 5, 12);
      ctx.stroke();
    }
    ctx.restore();
  } else if (kind === 'kebab') {
    ctx.fillStyle = '#73311d';
    for (const dy of [-10, 2, 14]) {
      ctx.beginPath();
      ctx.roundRect(48, 80 + dy, 64, 9, 4);
      ctx.fill();
    }
    // Grilled tomato & parsley
    ctx.fillStyle = '#cc3f2b';
    ctx.beginPath();
    ctx.arc(58, 76, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e9146';
    ctx.beginPath();
    ctx.arc(102, 78, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'falafel') {
    ctx.fillStyle = '#e2cf9f';
    ctx.beginPath();
    ctx.ellipse(80, 96, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f4e28';
    for (const [fx, fy] of [[60, 86], [80, 82], [100, 88], [68, 102], [92, 102]]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Kunafa
    ctx.fillStyle = '#df9836';
    ctx.beginPath();
    ctx.roundRect(48, 76, 64, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#7ab855';
    for (const px of [62, 74, 86, 98]) {
      ctx.beginPath();
      ctx.arc(px, 84, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTonic(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createLinearGradient(56, 56, 104, 132);
  g.addColorStop(0, '#2a6b4e');
  g.addColorStop(0.5, '#3b9b6f');
  g.addColorStop(1, '#184430');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(80, 98, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(220, 240, 230, 0.35)';
  ctx.fillRect(71, 46, 18, 26);
  ctx.fillStyle = '#9b6c3e';
  ctx.fillRect(70, 34, 20, 14);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(80, 98, 22, Math.PI * 1.1, Math.PI * 1.48);
  ctx.stroke();

  ctx.fillStyle = '#d4a359';
  ctx.fillRect(66, 92, 28, 12);
}

function drawWhetstone(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.translate(80, 82);
  ctx.rotate(-0.32);
  const g = ctx.createLinearGradient(-42, -16, 42, 18);
  g.addColorStop(0, '#cbb999');
  g.addColorStop(0.5, '#9f8f74');
  g.addColorStop(1, '#685b47');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-42, -18, 84, 36, 6);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-36, -12);
  ctx.lineTo(36, -12);
  ctx.stroke();
  ctx.restore();
}

function drawSilkThread(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(54, 38, 52, 12);
  ctx.fillRect(54, 110, 52, 12);

  const g = ctx.createLinearGradient(58, 50, 102, 110);
  g.addColorStop(0, '#f2cf88');
  g.addColorStop(0.5, '#cfa04c');
  g.addColorStop(1, '#8c6422');
  ctx.fillStyle = g;
  ctx.fillRect(58, 50, 44, 60);

  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  for (let y = 56; y <= 104; y += 6) {
    ctx.beginPath();
    ctx.moveTo(58, y);
    ctx.lineTo(102, y);
    ctx.stroke();
  }
}

function drawShadowShards(ctx: CanvasRenderingContext2D): void {
  const glow = ctx.createRadialGradient(80, 82, 8, 80, 82, 56);
  glow.addColorStop(0, 'rgba(168, 85, 247, 0.45)');
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.2)');
  glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(16, 20, 128, 128);

  const drawCrystal = (cx: number, cy: number, w: number, h: number, tilt: number, c1: string, c2: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    const g = ctx.createLinearGradient(-w, -h, w, h);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.15);
    ctx.lineTo(w * 0.72, h * 0.85);
    ctx.lineTo(0, h);
    ctx.lineTo(-w * 0.72, h * 0.85);
    ctx.lineTo(-w, -h * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  };

  drawCrystal(54, 90, 14, 30, -0.35, '#a855f7', '#3b0764');
  drawCrystal(106, 92, 13, 28, 0.38, '#38bdf8', '#1e3a8a');
  drawCrystal(80, 78, 19, 44, 0.04, '#e9d5ff', '#7e22ce');
}

export function getItemImageUrl(itemId: string): string {
  const existing = cache.get(itemId);
  if (existing) return existing;

  const [canvas, ctx] = makeCtx();

  switch (itemId) {
    case 'basic-hoodie':
      drawBackdrop(ctx, '#2a2824');
      drawHoodie(ctx, '#24262b', '#141518', false);
      break;
    case 'aleppo-hoodie':
      drawBackdrop(ctx, '#2b342e');
      drawHoodie(ctx, '#2d3a34', '#1a221e', true);
      break;
    case 'damascus-royal-hoodie':
      drawBackdrop(ctx, '#3e1e22');
      drawHoodie(ctx, '#6b272e', '#b68b44', true);
      break;
    case 'citadel-warden-hoodie':
      drawBackdrop(ctx, '#1e2736');
      drawHoodie(ctx, '#2f3a4d', '#d4a359', true);
      break;
    case 'guardian-hoodie':
      drawBackdrop(ctx, '#0b2533');
      drawGuardianHoodie(ctx);
      break;
    case 'pro-hoodie':
      drawBackdrop(ctx, '#3a180d');
      drawProHoodie(ctx);
      break;
    case 'guardian-hunter-hoodie':
      drawBackdrop(ctx, '#111d30');
      drawGuardianHunterHoodie(ctx);
      break;
    case 'guardian-slayer-sword':
      drawBackdrop(ctx, '#0f1d33');
      drawGuardianSlayerSword(ctx);
      break;
    case 'brooks-sword':
      drawBackdrop(ctx, '#3b160c');
      drawBrooksSword(ctx);
      break;
    case 'guardian-sword':
      drawBackdrop(ctx, '#0d2636');
      drawSword(ctx, '#8af0ff', '#2a4154', '#9aa8ba', false);
      break;
    case 'guardian-crown':
      drawBackdrop(ctx, '#102736');
      drawGuardianCrown(ctx);
      break;
    case 'linen-damascus-shirt':
      drawBackdrop(ctx, '#363024');
      drawShirt(ctx, '#e2d7c2', '#cbbca0');
      break;
    case 'indigo-artisan-shirt':
      drawBackdrop(ctx, '#1c2b3d');
      drawShirt(ctx, '#2b4970', '#d4a359');
      break;
    case 'silk-emperor-tunic':
      drawBackdrop(ctx, '#3d2c1b');
      drawShirt(ctx, '#9f7539', '#f2cf88');
      break;
    case 'cotton-cargo-pants':
      drawBackdrop(ctx, '#352e25');
      drawPants(ctx, '#8b7b63', '#422a1b');
      break;
    case 'olive-traveler-pants':
      drawBackdrop(ctx, '#263125');
      drawPants(ctx, '#47553c', '#2e2418');
      break;
    case 'reinforced-obsidian-pants':
      drawBackdrop(ctx, '#222429');
      drawPants(ctx, '#23262d', '#b88d44');
      break;
    case 'leather-souq-boots':
      drawBackdrop(ctx, '#34241a');
      drawShoes(ctx, '#6e4326', '#1c1816', '#8d5936');
      break;
    case 'swift-runner-shoes':
      drawBackdrop(ctx, '#1b3136');
      drawShoes(ctx, '#2d6870', '#e5dec9', '#d4a359');
      break;
    case 'citadel-greaves-boots':
      drawBackdrop(ctx, '#2e261d');
      drawShoes(ctx, '#2a2a2e', '#141416', '#d4a359');
      break;
    case 'damascus-shawarma':
      drawBackdrop(ctx, '#3a2717');
      drawFoodPlate(ctx, 'shawarma');
      break;
    case 'aleppo-kebab':
      drawBackdrop(ctx, '#3c1f19');
      drawFoodPlate(ctx, 'kebab');
      break;
    case 'falafel-plate':
      drawBackdrop(ctx, '#26321f');
      drawFoodPlate(ctx, 'falafel');
      break;
    case 'kunafa-nabulsia':
      drawBackdrop(ctx, '#3b2914');
      drawFoodPlate(ctx, 'kunafa');
      break;
    case 'jasmine-tea':
      drawBackdrop(ctx, '#292c1e');
      drawFoodPlate(ctx, 'tea');
      break;
    case 'qamar-al-din':
      drawBackdrop(ctx, '#3d2415');
      drawFoodPlate(ctx, 'qamar');
      break;
    case 'basic-sword':
      drawBackdrop(ctx, '#2d2b28');
      drawSword(ctx, '#cfd4da', '#7c828a', '#6b7075', false);
      break;
    case 'damascus-sword':
      drawBackdrop(ctx, '#1e3540');
      drawSword(ctx, '#9be0eb', '#3b7382', '#d4a359', false);
      break;
    case 'citadel-sabre':
      drawBackdrop(ctx, '#3e2918');
      drawSword(ctx, '#ffe2a6', '#b8822e', '#e5b85c', true);
      break;
    case 'jasmine-tonic':
      drawBackdrop(ctx, '#1b3528');
      drawTonic(ctx);
      break;
    case 'aleppo-whetstone':
      drawBackdrop(ctx, '#332b20');
      drawWhetstone(ctx);
      break;
    case 'shadow-shards':
      drawBackdrop(ctx, '#1b1138');
      drawShadowShards(ctx);
      break;
    case 'shadow-shard': {
      drawBackdrop(ctx, '#281347');
      const sg = ctx.createLinearGradient(60, 26, 102, 134);
      sg.addColorStop(0, '#c4b5fd');
      sg.addColorStop(0.5, '#9333ea');
      sg.addColorStop(1, '#38bdf8');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(80, 22);
      ctx.lineTo(114, 68);
      ctx.lineTo(94, 134);
      ctx.lineTo(64, 136);
      ctx.lineTo(46, 74);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(80, 22);
      ctx.lineTo(78, 134);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'war-boss-destruction-mace': {
      drawBackdrop(ctx, '#2b120b');
      const aura = ctx.createRadialGradient(84, 58, 6, 84, 58, 56);
      aura.addColorStop(0, 'rgba(255, 108, 28, 0.55)');
      aura.addColorStop(1, 'rgba(255, 45, 0, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(10, 10, 140, 140);
      ctx.save();
      ctx.translate(80, 80);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = '#2c292b';
      ctx.fillRect(-4, -18, 8, 68);
      ctx.fillStyle = '#ff6a1a';
      ctx.beginPath();
      ctx.arc(0, -32, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b191c';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'war-boss-hunter-scythe': {
      drawBackdrop(ctx, '#280d14');
      const aura = ctx.createRadialGradient(80, 72, 6, 80, 72, 56);
      aura.addColorStop(0, 'rgba(244, 63, 94, 0.45)');
      aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(10, 10, 140, 140);
      ctx.save();
      ctx.translate(82, 82);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(-8, -10, 34, -Math.PI * 0.72, Math.PI * 0.25);
      ctx.stroke();
      ctx.strokeStyle = '#1f232c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(16, -24);
      ctx.lineTo(-18, 42);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'war-boss-darkness-blade': {
      drawBackdrop(ctx, '#1c0f2e');
      const aura = ctx.createRadialGradient(80, 72, 6, 80, 72, 62);
      aura.addColorStop(0, 'rgba(168, 85, 247, 0.5)');
      aura.addColorStop(1, 'rgba(126, 34, 206, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(8, 8, 144, 144);
      drawSword(ctx, '#c084fc', '#161124', '#9333ea', false);
      break;
    }
    case 'damascus-silk':
    default:
      drawBackdrop(ctx, '#382c1a');
      drawSilkThread(ctx);
      break;
  }

  const url = canvas.toDataURL('image/png');
  cache.set(itemId, url);
  return url;
}
