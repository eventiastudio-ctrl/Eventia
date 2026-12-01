// Constancias (P11, P20, /verificar; RN-61…65, D59–D63) y gafete en PDF (P10, RN-64).
import {
  componerPdf,
  configuracionPredeterminada,
  formatoDeRuta,
  normalizarConfiguracion,
  type Configuracion,
  type DatosDocumento,
  type Fondo,
  type TipoPlantilla,
} from './compartido/composicion';
import { supabase } from './supabase';
import { descargarArchivo } from './api/almacenamiento';

export type EstadoEmision = 'disponible' | 'no_terminado' | 'cancelado';

/** RN-62a (D62): se emite si el evento terminó o está cerrado; nunca en borrador ni cancelado. */
export function estadoEmision(e: { estado: string; termina_en: string }, ahora = new Date()): EstadoEmision {
  if (e.estado === 'cancelado') return 'cancelado';
  if (e.estado === 'cerrado') return 'disponible';
  if (e.estado === 'publicado' && Date.parse(e.termina_en) <= ahora.getTime()) return 'disponible';
  return 'no_terminado';
}

export { normalizarFolio } from './folio';

export function lotes<T>(elementos: readonly T[], tamano: number): T[][] {
  const r: T[][] = [];
  for (let i = 0; i < elementos.length; i += tamano) r.push(elementos.slice(i, i + tamano));
  return r;
}

export function resumirDestinatarios(lista: readonly { elegible: boolean; folio: string | null; archivo_listo: boolean }[]) {
  return {
    porEmitir: lista.filter((d) => d.elegible && !d.folio).length,
    emitidas: lista.filter((d) => d.folio).length,
    pdfPendientes: lista.filter((d) => d.folio && !d.archivo_listo).length,
    noElegibles: lista.filter((d) => !d.elegible && !d.folio).length,
  };
}

export function textoAsistencia(
  d: { asistidas: number; base: number },
  esAgrupador: boolean,
  concepto: 'participante' | 'responsable',
): string {
  if (concepto === 'responsable') return 'Responsable de actividad';
  if (!esAgrupador) return d.asistidas > 0 ? 'Asistió' : 'No asistió';
  if (d.base === 0) return 'Sin actividades registradas';
  return `Asistió a ${d.asistidas} de ${d.base} (${Math.round((d.asistidas * 100) / d.base)} %)`;
}

export interface ResultadoGeneracion {
  generadas: string[];
  fallidas: { folio: string; error: string }[];
}

export function unirResultados(partes: readonly ResultadoGeneracion[]): ResultadoGeneracion {
  return {
    generadas: partes.flatMap((p) => p.generadas),
    fallidas: partes.flatMap((p) => p.fallidas),
  };
}

/** Lote por llamada a la Edge Function (ella acepta hasta 50). */
export const LOTE_PDF = 25;

async function codigoDeFuncion(error: unknown): Promise<string> {
  const contexto = (error as { context?: unknown }).context;
  if (contexto instanceof Response) {
    try {
      const cuerpo = (await contexto.json()) as { error?: unknown };
      if (typeof cuerpo.error === 'string') return cuerpo.error;
    } catch {
      /* sin cuerpo JSON */
    }
  }
  return 'SIN_CONEXION';
}

/** Llama a `generar_constancias` por lotes (D4). Un lote que falla entero marca sus folios
 *  como fallidos con el código que devolvió la función (o SIN_CONEXION). */
export async function generarPdfs(
  eventoId: string,
  folios: readonly string[],
  alAvanzar?: (hechos: number, total: number) => void,
): Promise<ResultadoGeneracion> {
  const partes: ResultadoGeneracion[] = [];
  let hechos = 0;
  for (const lote of lotes(folios, LOTE_PDF)) {
    const { data, error } = await supabase.functions.invoke<ResultadoGeneracion>('generar_constancias', {
      body: { evento_id: eventoId, folios: lote },
    });
    if (error || !data) {
      const codigo = error ? await codigoDeFuncion(error) : 'ERROR_INTERNO';
      partes.push({ generadas: [], fallidas: lote.map((folio) => ({ folio, error: codigo })) });
    } else {
      partes.push(data);
    }
    hechos += lote.length;
    alAvanzar?.(hechos, folios.length);
  }
  return unirResultados(partes);
}

/** Baja la imagen base de una plantilla (bucket privado) para componer en el cliente. */
export async function descargarFondo(ruta: string | null | undefined): Promise<Fondo | null> {
  if (!ruta) return null;
  const formato = formatoDeRuta(ruta);
  if (!formato) return null;
  const data = await descargarArchivo('plantillas', ruta);
  return { bytes: new Uint8Array(await data.arrayBuffer()), formato };
}

/** Compone y descarga un PDF en el navegador (gafete o vista previa). */
export async function descargarPdf(opciones: {
  tipo: TipoPlantilla;
  configuracion: unknown;
  fondo: Fondo | null;
  datos: DatosDocumento;
  archivo: string;
  titulo?: string;
}) {
  const configuracion: Configuracion = opciones.configuracion
    ? normalizarConfiguracion(opciones.configuracion, opciones.tipo)
    : configuracionPredeterminada(opciones.tipo);
  const bytes = await componerPdf({
    tipo: opciones.tipo,
    configuracion,
    fondo: opciones.fondo,
    datos: opciones.datos,
    ...(opciones.titulo ? { titulo: opciones.titulo } : {}),
  });
  guardarArchivo(new Blob([bytes as BlobPart], { type: 'application/pdf' }), opciones.archivo);
}

export function guardarArchivo(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Nombre de archivo seguro: «gafete-semana-cultural.pdf». */
export function nombreArchivo(prefijo: string, texto: string): string {
  const limpio = texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${prefijo}${limpio ? `-${limpio}` : ''}.pdf`;
}
