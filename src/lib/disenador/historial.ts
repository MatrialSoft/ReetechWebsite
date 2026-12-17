/** Historial para deshacer y rehacer. Guarda estados serializados; ignora estados repetidos. */
export class Historial {
  private pila: string[] = [];
  private indice = -1;

  constructor(private readonly limite = 60) {}

  registrar(estado: string): void {
    if (this.pila[this.indice] === estado) return;
    this.pila = this.pila.slice(0, this.indice + 1);
    this.pila.push(estado);
    if (this.pila.length > this.limite) this.pila.shift();
    this.indice = this.pila.length - 1;
  }

  /** Reinicia el historial con un estado base (al cargar un diseño). */
  reiniciar(estado: string): void {
    this.pila = [estado];
    this.indice = 0;
  }

  get puedeDeshacer(): boolean {
    return this.indice > 0;
  }

  get puedeRehacer(): boolean {
    return this.indice < this.pila.length - 1;
  }

  deshacer(): string | null {
    if (!this.puedeDeshacer) return null;
    this.indice--;
    return this.pila[this.indice];
  }

  rehacer(): string | null {
    if (!this.puedeRehacer) return null;
    this.indice++;
    return this.pila[this.indice];
  }
}
