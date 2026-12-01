import { describe, expect, it } from 'vitest';
import { estadoEmision, lotes, nombreArchivo, normalizarFolio, resumirDestinatarios, textoAsistencia, unirResultados } from './constancias';

const AHORA = new Date('2026-11-23T18:00:00Z');

describe('estadoEmision (RN-62a, D62)', () => {
  it('terminado o cerrado → se puede', () => {
    expect(estadoEmision({ estado: 'publicado', termina_en: '2026-11-22T00:00:00Z' }, AHORA)).toBe('disponible');
    expect(estadoEmision({ estado: 'cerrado', termina_en: '2026-12-22T00:00:00Z' }, AHORA)).toBe('disponible');
  });
  it('publicado sin terminar o borrador → aún no', () => {
    expect(estadoEmision({ estado: 'publicado', termina_en: '2026-11-24T00:00:00Z' }, AHORA)).toBe('no_terminado');
    expect(estadoEmision({ estado: 'borrador', termina_en: '2026-11-01T00:00:00Z' }, AHORA)).toBe('no_terminado');
  });
  it('cancelado → nunca', () => {
    expect(estadoEmision({ estado: 'cancelado', termina_en: '2026-11-01T00:00:00Z' }, AHORA)).toBe('cancelado');
  });
});

describe('normalizarFolio (RN-65)', () => {
  it('quita espacios y pasa a mayúsculas', () => {
    expect(normalizarFolio(' evt-2026-ab cd2f ')).toBe('EVT-2026-ABCD2F');
  });
});

describe('lotes', () => {
  it('parte en grupos del tamaño pedido', () => {
    expect(lotes([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(lotes([], 3)).toEqual([]);
  });
});

describe('resumen de destinatarios (P20)', () => {
  const d = (elegible: boolean, folio: string | null, archivo_listo = false) => ({ elegible, folio, archivo_listo });
  it('cuenta pendientes de emitir, emitidas, PDF pendientes y no elegibles', () => {
    expect(resumirDestinatarios([d(true, null), d(true, 'F1', true), d(true, 'F2'), d(false, null)])).toEqual({
      porEmitir: 1,
      emitidas: 2,
      pdfPendientes: 1,
      noElegibles: 1,
    });
  });

  it('textoAsistencia según el tipo de evento', () => {
    expect(textoAsistencia({ asistidas: 4, base: 5 }, true, 'participante')).toBe('Asistió a 4 de 5 (80 %)');
    expect(textoAsistencia({ asistidas: 0, base: 0 }, true, 'participante')).toBe('Sin actividades registradas');
    expect(textoAsistencia({ asistidas: 1, base: 1 }, false, 'participante')).toBe('Asistió');
    expect(textoAsistencia({ asistidas: 0, base: 1 }, false, 'participante')).toBe('No asistió');
    expect(textoAsistencia({ asistidas: 0, base: 0 }, false, 'responsable')).toBe('Responsable de actividad');
  });
});

describe('unirResultados', () => {
  it('acumula generadas y fallidas de varios lotes', () => {
    expect(
      unirResultados([
        { generadas: ['A'], fallidas: [] },
        { generadas: ['B'], fallidas: [{ folio: 'C', error: 'ERROR_PDF' }] },
      ]),
    ).toEqual({ generadas: ['A', 'B'], fallidas: [{ folio: 'C', error: 'ERROR_PDF' }] });
  });
});

describe('nombreArchivo', () => {
  it('sin acentos ni signos', () => {
    expect(nombreArchivo('gafete', 'Semana Cultural «Mérida» 2026')).toBe('gafete-semana-cultural-merida-2026.pdf');
    expect(nombreArchivo('constancia', '')).toBe('constancia.pdf');
  });
});
