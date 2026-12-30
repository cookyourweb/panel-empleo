import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * La seccion "Tu clave de IA" de /cuenta salia en ingles con botones rotos
 * («ShowSh», «Save keySa») y dos avisos en español. Causa: un i18n puesto en un
 * elemento que por dentro tiene @if. Angular saca el mensaje con los bloques
 * dentro y la traduccion de un solo texto no encaja; ademas, los avisos
 * ni llevaban i18n. Estas pruebas fijan que cada texto de la seccion es un
 * mensaje suyo, y que su traduccion es la esperada y esta en ingles.
 */
const PLANTILLA = "src/app/cuenta/cuenta.page.html";
const ORIGEN = "src/locale/messages.xlf";
const INGLES = "src/locale/messages.en.xlf";

function destinos(ruta: string): Map<string, { origen: string; destino: string | null }> {
  const xlf = readFileSync(ruta, "utf8");
  return new Map(
    [...xlf.matchAll(/<unit id="([^"]+)">([\s\S]*?)<\/unit>/g)].map(([, id, cuerpo]) => [
      id,
      {
        origen: /<source>([\s\S]*?)<\/source>/.exec(cuerpo)?.[1] ?? "",
        destino: /<target>([\s\S]*?)<\/target>/.exec(cuerpo)?.[1] ?? null,
      },
    ]),
  );
}

const PH = '<ph id="0" equiv="INTERPOLATION" disp="{{ trialRestante() }}"/>';
const ESPERADO: Record<string, [string, string]> = {
  "cuenta.ia.titulo": ["Tu clave de IA", "Your AI key"],
  "cuenta.ia.campo": ["API key", "API key"],
  "cuenta.ia.mostrar": ["Mostrar", "Show"],
  "cuenta.ia.ocultar": ["Ocultar", "Hide"],
  "cuenta.ia.guardar": ["Guardar clave", "Save key"],
  "cuenta.ia.guardando": ["Guardando…", "Saving…"],
  "cuenta.ia.borrar": ["Borrar clave", "Delete key"],
  "cuenta.ia.estado.configurada": [
    `Clave configurada. Te quedan ${PH} generaciones gratuitas.`,
    `Key set. You have ${PH} free generations left.`,
  ],
  "cuenta.ia.estado.sinclave": [
    `No has configurado tu clave. Trials restantes: ${PH}.`,
    `You have not set your key. Trials left: ${PH}.`,
  ],
  "cuenta.ia.consigue.inicio": ["¿No tienes clave? Consíguela en", "Don't have a key? Get one from"],
  "cuenta.ia.consigue.o": ["o", "or"],
  "cuenta.ia.gratis": [
    "Esta herramienta es gratuita y puedes usarla con tus propios créditos de IA. Así pagas solo lo que consumes.",
    "This tool is free and you can use it with your own AI credits. That way you only pay for what you use.",
  ],
};

const html = readFileSync(PLANTILLA, "utf8");
const origen = destinos(ORIGEN);
const ingles = destinos(INGLES);

describe("cuenta: seccion de la clave de IA", () => {
  it("ningun elemento con i18n lleva un @if o @else dentro", () => {
    const rotos = [...html.matchAll(/<(\w[\w-]*)\b[^>]*\si18n="[^"]*@@([\w.]+)"[^>]*>([\s\S]*?)<\/\1\s*>/g)]
      .filter(([, , , cuerpo]) => /@(if|else|for|switch)\b/.test(cuerpo))
      .map(([, , id]) => id);

    expect(rotos).toEqual([]);
  });

  it.each(Object.entries(ESPERADO))("%s: esta en la plantilla con su id", (id) => {
    expect(html).toContain(`@@${id}"`);
  });

  it.each(Object.entries(ESPERADO))("%s: el origen es el texto en español", (id, [es]) => {
    expect(origen.get(id)?.origen.replace(/\s+/g, " ").trim()).toBe(es);
  });

  it.each(Object.entries(ESPERADO))("%s: en ingles se traduce exactamente", (id, [, en]) => {
    expect(ingles.get(id)?.destino?.replace(/\s+/g, " ").trim()).toBe(en);
  });

  it("los botones salen exactamente como Show, Save key y Delete key", () => {
    expect(ingles.get("cuenta.ia.mostrar")?.destino).toBe("Show");
    expect(ingles.get("cuenta.ia.guardar")?.destino).toBe("Save key");
    expect(ingles.get("cuenta.ia.borrar")?.destino).toBe("Delete key");
  });

  it("la ayuda de la clave dice en ingles que tambien lee el CV y rellena el perfil", () => {
    expect(origen.get("cuenta.ia.ayuda")?.origen.replace(/\s+/g, " ")).toContain("y para leer tu CV y rellenar tu perfil.");
    expect(ingles.get("cuenta.ia.ayuda")?.destino?.replace(/\s+/g, " ")).toContain("and to read your CV and fill in your profile.");
  });

  it("ningun mensaje dice que el CV va a Anthropic y Groq: va a uno u otro", () => {
    const juntos = [...origen, ...ingles]
      .filter(([, u]) => /Anthropic (y|and) (a )?Groq/.test(`${u.origen} ${u.destino ?? ""}`))
      .map(([id]) => id)
      // Es una nota de los enlaces a las dos consolas, no dice a donde va el CV.
      .filter((id) => id !== "cuenta.ia.consigue.o");

    expect([...new Set(juntos)]).toEqual([]);
  });

  it("ningun mensaje de cuenta.ia ni de cuota tiene español en ingles", () => {
    const ESPAÑOL = /[¿¡ñáéíóú]|\b(clave|tu|tus|puedes|cuota|restantes|gratuitas?)\b/i;
    const mezclados = [...ingles]
      .filter(([id]) => /^(cuenta\.ia|cuota)\./.test(id))
      .filter(([, { destino }]) => ESPAÑOL.test((destino ?? "").replace(/<[^>]*>/g, "")))
      .map(([id]) => id);

    expect(mezclados).toEqual([]);
  });
});
