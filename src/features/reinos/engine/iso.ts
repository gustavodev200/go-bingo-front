import { REINOS_MAP } from '@/contracts';

/** Meia largura e meia altura de uma casa na tela, com zoom 1. */
export const HW = 32;
export const HH = 16;

export const project = (x: number, y: number): [number, number] => [(x - y) * HW, (x + y) * HH];
export const unproject = (px: number, py: number): [number, number] => [(px / HW + py / HH) / 2, (py / HH - px / HW) / 2];

/** Câmera: ponto do mundo (em pixels de zoom 1) no centro da tela. */
export class Camera {
  x = 0;
  y = REINOS_MAP * HH;
  zoom = 1;
  width = 1;
  height = 1;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.clamp();
  }
  minZoom() {
    return Math.max(0.28, Math.min(this.width / (REINOS_MAP * HW * 2 + 160), this.height / (REINOS_MAP * HH * 2 + 160)));
  }
  clamp() {
    this.zoom = Math.min(2.2, Math.max(this.minZoom(), this.zoom));
    const w = REINOS_MAP * HW;
    const h = REINOS_MAP * HH;
    this.x = Math.min(w, Math.max(-w, this.x));
    this.y = Math.min(h * 2, Math.max(0, this.y));
  }
  pan(dx: number, dy: number) {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
  }
  /** Aproxima mantendo o ponto (px, py) da tela parado. */
  zoomAt(factor: number, px: number, py: number) {
    const [wx, wy] = this.toWorldPx(px, py);
    this.zoom *= factor;
    this.zoom = Math.min(2.2, Math.max(this.minZoom(), this.zoom));
    this.x = wx - (px - this.width / 2) / this.zoom;
    this.y = wy - (py - this.height / 2) / this.zoom;
    this.clamp();
  }
  private toWorldPx(px: number, py: number): [number, number] {
    return [this.x + (px - this.width / 2) / this.zoom, this.y + (py - this.height / 2) / this.zoom];
  }
  /** Ponto da tela → posição em casas. */
  toTile(px: number, py: number): [number, number] {
    return unproject(...this.toWorldPx(px, py));
  }
  /** Posição em casas → ponto da tela. */
  toScreen(x: number, y: number): [number, number] {
    const [wx, wy] = project(x, y);
    return [(wx - this.x) * this.zoom + this.width / 2, (wy - this.y) * this.zoom + this.height / 2];
  }
}
