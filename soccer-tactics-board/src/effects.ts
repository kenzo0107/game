interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  size: number;
  color: string;
  life: number;
}

const CONFETTI_COLORS = ['#ffd23f', '#ff5e7e', '#3aa0ff', '#2ecc71', '#a86bf0', '#ff9e2c'];
const GRAVITY = 900;

function nextFrame(): Promise<number> {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

/** 盤面の canvas に描き込むと 2D/3D で同じ演出を作り分けることになるため、上に重ねた別レイヤーで描く */
export class GameEffects {
  private readonly confettiCanvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private running = false;

  constructor(private readonly host: HTMLElement) {
    this.confettiCanvas = document.createElement('canvas');
    this.confettiCanvas.className = 'fx-confetti';
    host.appendChild(this.confettiCanvas);
    const ctx = this.confettiCanvas.getContext('2d');
    if (!ctx) throw new Error('2D context is not available');
    this.ctx = ctx;
  }

  confetti(count = 90): void {
    const { width, height } = this.resizeCanvas();
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      this.particles.push({
        x: fromLeft ? -10 : width + 10,
        y: height * (0.55 + Math.random() * 0.3),
        vx: (fromLeft ? 1 : -1) * (180 + Math.random() * 320),
        vy: -(520 + Math.random() * 420),
        spin: (Math.random() - 0.5) * 14,
        angle: Math.random() * Math.PI,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 2.6 + Math.random() * 0.8,
      });
    }
    if (!this.running) void this.loop();
  }

  private resizeCanvas(): { width: number; height: number } {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.confettiCanvas.width !== Math.round(width * dpr)) {
      this.confettiCanvas.width = Math.round(width * dpr);
      this.confettiCanvas.height = Math.round(height * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  private async loop(): Promise<void> {
    this.running = true;
    let last = await nextFrame();
    while (this.particles.length > 0) {
      const now = await nextFrame();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { width, height } = this.resizeCanvas();
      this.ctx.clearRect(0, 0, width, height);
      this.particles = this.particles.filter((p) => (p.life -= dt) > 0 && p.y < height + 40);
      for (const p of this.particles) {
        p.vy += GRAVITY * dt;
        p.vx *= 0.99;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        this.ctx.save();
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.angle);
        this.ctx.globalAlpha = Math.min(1, p.life);
        this.ctx.fillStyle = p.color;
        this.ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        this.ctx.restore();
      }
    }
    this.ctx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
    this.running = false;
  }

  popText(text: string, kind: 'score' | 'combo' | 'miss', x?: number, y?: number): void {
    const pop = document.createElement('div');
    pop.className = `fx-pop ${kind}`;
    pop.textContent = text;
    pop.style.left = `${x ?? this.host.clientWidth / 2}px`;
    pop.style.top = `${y ?? this.host.clientHeight * 0.42}px`;
    this.host.appendChild(pop);
    pop.addEventListener('animationend', () => pop.remove());
  }

  shake(target: HTMLElement): void {
    target.classList.remove('fx-shake');
    // 同じクラスを付け直すだけではアニメーションが再生されないため、レイアウトを一度確定させる
    void target.offsetWidth;
    target.classList.add('fx-shake');
  }

  async countdown(labels: string[], onTick: (index: number) => void): Promise<void> {
    const overlay = document.createElement('div');
    overlay.className = 'fx-countdown';
    this.host.appendChild(overlay);
    try {
      for (let i = 0; i < labels.length; i++) {
        const label = document.createElement('span');
        label.className = i === labels.length - 1 ? 'go' : '';
        label.textContent = labels[i];
        overlay.replaceChildren(label);
        onTick(i);
        await new Promise((resolve) => setTimeout(resolve, i === labels.length - 1 ? 650 : 600));
      }
    } finally {
      overlay.remove();
    }
  }
}
