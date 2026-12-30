import { useState, useRef, useEffect } from "react";
import { supabase, normalizarTelefone } from "./lib/supabase";
import { LEGAL_VERSAO, DOCS_LEGAIS, ORDEM_DOCS_LEGAIS } from "./legal";
import { Analytics } from "@vercel/analytics/react";

// ── Origem do registo (canal de aquisição) ─────────────────────────────────────
// URL → localStorage: guarda ?o=valor (ex.: ?o=fb, ?o=ig, ?o=inf-nome) só na 1.ª visita com origem.
// Nunca sobrescreve uma origem já guardada e não cria nenhuma se o URL não tiver ?o=.
const CHAVE_ORIGEM = "klaco_origem";
function guardarOrigemDoUrl() {
  try {
    if (window.localStorage.getItem(CHAVE_ORIGEM)) return; // já existe: mantém
    const bruto = new URLSearchParams(window.location.search).get("o");
    const valor = (bruto || "").trim().toLowerCase();
    // Só letras, números, "-" e "_" (máx. 40): valor seguro, sem tocar no resto do URL.
    if (/^[a-z0-9_-]{1,40}$/.test(valor)) window.localStorage.setItem(CHAVE_ORIGEM, valor);
  } catch (e) {}
}
function lerOrigem() {
  try { return window.localStorage.getItem(CHAVE_ORIGEM) || null; } catch (e) { return null; }
}
guardarOrigemDoUrl();

// ── Contactos da Klaco (fonte única; evita endereços duplicados pela app) ──────
const CONTACTOS = {
  invoice: "invoice@klaco.app",     // pagamentos e faturas
  comercial: "comercial@klaco.app", // sugestões, elogios, informação e assuntos comerciais
  suporte: "suporte@klaco.app",     // problemas técnicos, bugs e dificuldades de utilização
  whatsapp: "244952272299",         // internacional, para wa.me
  whatsappTexto: "952 272 299",
};

// ── Ícones próprios (SVG de dois tons: contorno + preenchimento suave) ──────────
// Substituem os emojis da interface: iguais em qualquer telemóvel e na cor da marca.
const IC_F = 'fill="currentColor" fill-opacity=".2"';
const ICONES = {
  home: `<path d="M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5h-15a.5.5 0 0 1-.5-.5z" ${IC_F}/><path d="M9.5 20v-5.5h5V20"/>`,
  target: `<circle cx="12" cy="12" r="8.5" ${IC_F}/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/>`,
  chart: `<rect x="4" y="12" width="4" height="8" rx="1.2" ${IC_F}/><rect x="10" y="7" width="4" height="13" rx="1.2" ${IC_F}/><rect x="16" y="4" width="4" height="16" rx="1.2" ${IC_F}/>`,
  sliders: `<path d="M4 7h8M17 7h3M4 12h3M12 12h8M4 17h10M19 17h1"/><circle cx="14.5" cy="7" r="2.2" ${IC_F}/><circle cx="9.5" cy="12" r="2.2" ${IC_F}/><circle cx="16.5" cy="17" r="2.2" ${IC_F}/>`,
  sparkle: `<path d="M12 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z" ${IC_F}/>`,
  trend: `<path d="M3.5 17l6-6 4 4 7-7"/><path d="M15.5 8h5v5"/>`,
  trendDown: `<path d="M3.5 7l6 6 4-4 7 7"/><path d="M15.5 16h5v-5"/>`,
  user: `<circle cx="12" cy="8" r="4" ${IC_F}/><path d="M4.5 20c.6-3.6 3.7-5.5 7.5-5.5s6.9 1.9 7.5 5.5"/>`,
  users: `<circle cx="9" cy="8.5" r="3.5" ${IC_F}/><path d="M2.8 19.5c.5-3.2 3.1-4.8 6.2-4.8s5.7 1.6 6.2 4.8"/><path d="M15.5 5.3a3.4 3.4 0 0 1 0 6.4M17.5 14.8c2 .5 3.3 2 3.7 4.7"/>`,
  card: `<rect x="3" y="5.5" width="18" height="13" rx="2.5" ${IC_F}/><path d="M3 10h18"/>`,
  list: `<rect x="5" y="3.5" width="14" height="17" rx="2.5" ${IC_F}/><path d="M9 9h6M9 13h6M9 17h3.5"/>`,
  arrowin: `<circle cx="12" cy="12" r="8.5" ${IC_F}/><path d="M12 8v7.5M8.8 12.8L12 16l3.2-3.2"/>`,
  tag: `<path d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7l8.3 8.3a2 2 0 0 1 0 2.8l-5.9 5.9a2 2 0 0 1-2.8 0z" ${IC_F}/><circle cx="8" cy="8" r="1.2" fill="currentColor"/>`,
  star: `<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z" ${IC_F}/>`,
  starFull: `<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z" fill="currentColor"/>`,
  chat: `<path d="M4.5 5.5h15A1.5 1.5 0 0 1 21 7v8.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17h-1A1.5 1.5 0 0 1 3 15.5V7a1.5 1.5 0 0 1 1.5-1.5z" ${IC_F}/>`,
  bell: `<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" ${IC_F}/><path d="M10 20.5a2 2 0 0 0 4 0"/>`,
  megaphone: `<path d="M4 10v4h3l7 4V6L7 10z" ${IC_F}/><path d="M17.5 9a4 4 0 0 1 0 6"/>`,
  chev: `<path d="M9.5 6l6 6-6 6"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  x: `<path d="M6 6l12 12M18 6L6 18"/>`,
  pencil: `<path d="M14.5 5.5l4 4"/><path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z" ${IC_F}/>`,
  logout: `<path d="M9.5 4.5h-4A1.5 1.5 0 0 0 4 6v12a1.5 1.5 0 0 0 1.5 1.5h4"/><path d="M15 8l4 4-4 4M19 12H9.5"/>`,
  alert: `<path d="M12 4l9 16H3z" ${IC_F}/><path d="M12 10v4.5M12 17.2v.1"/>`,
  alertCircle: `<circle cx="12" cy="12" r="8.5" ${IC_F}/><path d="M12 8v5M12 16v.1"/>`,
  checkCircle: `<circle cx="12" cy="12" r="8.5" ${IC_F}/><path d="M8.2 12.4l2.6 2.6 5-5.4"/>`,
  xCircle: `<circle cx="12" cy="12" r="8.5" ${IC_F}/><path d="M9 9l6 6M15 9l-6 6"/>`,
  hourglass: `<path d="M7 4h10M7 20h10M8 4v3.5a4 4 0 0 0 1.8 3.3L12 12l2.2-1.2A4 4 0 0 0 16 7.5V4M8 20v-3.5a4 4 0 0 1 1.8-3.3L12 12l2.2 1.2a4 4 0 0 1 1.8 3.3V20"/>`,
  gem: `<path d="M6.5 4h11l3.5 5-9 11L3 9z" ${IC_F}/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5"/>`,
  sprout: `<path d="M12 20v-7"/><path d="M12 13c0-3.500-2.500-5.500-6.500-5.500C5.500 11 8 13 12 13z" ${IC_F}/><path d="M12 13c0-3 2-5 6-5 0 3.500-2.200 5-6 5z" ${IC_F}/>`,
  bulb: `<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a5.5 5.5 0 0 0-3.200 10c.5.4.7.9.7 1.500v.5h5V15c0-.6.2-1.100.7-1.500A5.500 5.500 0 0 0 12 3.500z" ${IC_F}/>`,
  flame: `<path d="M12 3.5s5.500 4 5.500 9.500a5.500 5.500 0 0 1-11 0c0-2.200 1-3.700 2.200-5 .3 1.400 1.200 2.200 2 2.200C10.800 8 12 6 12 3.500z" ${IC_F}/>`,
  flag: `<path d="M5.5 21V4.5"/><path d="M5.5 5h11l-2 4 2 4h-11z" ${IC_F}/>`,
  gift: `<rect x="4" y="9" width="16" height="11" rx="2" ${IC_F}/><path d="M3 9h18V6H3zM12 6v14"/><path d="M12 6c-1-2.500-4.500-2.500-4 0M12 6c1-2.500 4.500-2.500 4 0"/>`,
  award: `<circle cx="12" cy="9" r="5.500" ${IC_F}/><path d="M8.500 13.500L7 21l5-2.500 5 2.500-1.500-7.500"/>`,
  medal: `<circle cx="12" cy="14.500" r="5.500" ${IC_F}/><path d="M8 3.500l4 6.500 4-6.500"/>`,
  sun: `<circle cx="12" cy="12" r="4" ${IC_F}/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>`,
  tree: `<path d="M12 3.500l5 7h-3l4 5.500H6l4-5.500H7z" ${IC_F}/><path d="M12 16v4.500"/>`,
  briefcase: `<rect x="3.500" y="7.500" width="17" height="12" rx="2.200" ${IC_F}/><path d="M9 7.500V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v1.500M3.500 13h17"/>`,
  cart: `<path d="M3.500 4.500H6l2 10h9.500l2-7H7.200"/><circle cx="9.500" cy="19" r="1.400" fill="currentColor"/><circle cx="17" cy="19" r="1.400" fill="currentColor"/>`,
  drop: `<path d="M12 3.500s6 6.200 6 10.500a6 6 0 0 1-12 0c0-4.300 6-10.500 6-10.500z" ${IC_F}/>`,
  fuel: `<rect x="5" y="4" width="9" height="16" rx="1.600" ${IC_F}/><path d="M5 10h9M14 8h2.500A1.500 1.500 0 0 1 18 9.500V16a1.500 1.500 0 0 0 3 0v-6l-2.500-2.500"/>`,
  car: `<path d="M4 15l1.800-5.200A2 2 0 0 1 7.700 8.500h8.600a2 2 0 0 1 1.900 1.300L20 15v3.500h-3V17H7v1.500H4z" ${IC_F}/><circle cx="7.800" cy="14.200" r=".9" fill="currentColor"/><circle cx="16.200" cy="14.200" r=".9" fill="currentColor"/>`,
  wifi: `<path d="M3.500 9.500a12 12 0 0 1 17 0M6.500 12.700a8 8 0 0 1 11 0M9.500 15.800a4 4 0 0 1 5 0"/><circle cx="12" cy="19" r="1.100" fill="currentColor"/>`,
  phone: `<rect x="7" y="3" width="10" height="18" rx="2.400" ${IC_F}/><path d="M10.500 18h3"/>`,
  pill: `<g transform="rotate(-40 12 12)"><rect x="3.500" y="8.500" width="17" height="7" rx="3.500" ${IC_F}/><path d="M12 8.500v7"/></g>`,
  book: `<path d="M5 4.500h6.500A1.500 1.500 0 0 1 13 6v14a2 2 0 0 0-2-2H5z" ${IC_F}/><path d="M19 4.500h-5A1.500 1.500 0 0 0 12.500 6v14a2 2 0 0 1 2-2H19z" ${IC_F}/>`,
  building: `<rect x="5" y="3.500" width="14" height="17" rx="1.600" ${IC_F}/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10.500 20.500V17h3v3.500"/>`,
  shirt: `<path d="M8.500 4l-5 3 2 3.500 2-1V20h9V9.500l2 1 2-3.500-5-3a3.500 3.500 0 0 1-7 0z" ${IC_F}/>`,
  dumbbell: `<path d="M6.500 8v8M17.500 8v8M3.500 10v4M20.500 10v4M6.500 12h11"/>`,
  ticket: `<path d="M3.500 8.500a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V10a2 2 0 0 0 0 4v1.500a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V14a2 2 0 0 0 0-4z" ${IC_F}/>`,
  film: `<rect x="3.500" y="5" width="17" height="14" rx="2" ${IC_F}/><path d="M8 5v14M16 5v14M3.500 9H8M16 9h4.500M3.500 15H8M16 15h4.500"/>`,
  scissors: `<circle cx="7" cy="7" r="2.500"/><circle cx="7" cy="17" r="2.500"/><path d="M9 8.600L20 19M9 15.400L20 5"/>`,
  cross: `<rect x="3.500" y="3.500" width="17" height="17" rx="3" ${IC_F}/><path d="M12 8v8M8 12h8"/>`,
  heart: `<path d="M12 20s-7.500-4.500-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z" ${IC_F}/>`,
  plane: `<path d="M21 4.500L3 11l6 2.500 2.500 6z" ${IC_F}/><path d="M9 13.500l5-5"/>`,
  bank: `<path d="M3.500 9L12 4l8.500 5z" ${IC_F}/><path d="M5.500 9v8M9.500 9v8M14.500 9v8M18.500 9v8M3.500 20h17"/>`,
  globe: `<circle cx="12" cy="12" r="8.500" ${IC_F}/><path d="M3.500 12h17M12 3.500c3 2.500 3 14.500 0 17M12 3.500c-3 2.500-3 14.500 0 17"/>`,
  shield: `<path d="M12 3.500l7 2.500v5.500c0 4.200-3 7.400-7 9-4-1.600-7-4.800-7-9V6z" ${IC_F}/>`,
  cap: `<path d="M2.500 9.500L12 5l9.500 4.500L12 14z" ${IC_F}/><path d="M6.500 11.800V16c1.500 1.500 3.400 2.200 5.500 2.200s4-.7 5.500-2.200v-4.200M21.500 9.500v5"/>`,
  utensils: `<path d="M7 3.500v7a2 2 0 0 0 2 2v8M5 3.500v5M9 3.500v5M17 20.500V3.500c-2.500 1.500-3.500 4-3.500 7H17"/>`,
  cup: `<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" ${IC_F}/><path d="M16 9.500h1.500a2.500 2.500 0 0 1 0 5H16M8 3.500v2M11 3.500v2"/>`,
  calendar: `<rect x="3.500" y="5" width="17" height="15" rx="2.400" ${IC_F}/><path d="M3.500 10h17M8 3.500v3M16 3.500v3"/>`,
  refresh: `<path d="M19.500 12a7.500 7.500 0 0 1-13 5.100M4.500 12a7.500 7.500 0 0 1 13-5.100"/><path d="M17.500 3.500v3.700h-3.700M6.500 20.500v-3.700h3.700"/>`,
  fingerprint: `<path d="M12 4a7 7 0 0 0-7 7v1.500M12 4a7 7 0 0 1 7 7v2.500c0 2.500-.5 4.500-1.500 6.500M8 11a4 4 0 0 1 8 0v2.500c0 2-.4 3.900-1.200 5.500M12 11v3.500c0 1.700-.3 3.200-.9 4.500M8 13.500c0 1.800-.3 3.600-1 5"/>`,
  camera: `<path d="M4 8h3l1.500-2h7L17 8h3v11H4z" ${IC_F}/><circle cx="12" cy="13" r="3.400"/>`,
  share: `<path d="M12 15V4M8 7.500L12 4l4 3.500"/><path d="M6 11H5a1.500 1.500 0 0 0-1.500 1.500v6A1.500 1.500 0 0 0 5 20h14a1.500 1.500 0 0 0 1.500-1.500v-6A1.500 1.500 0 0 0 19 11h-1"/>`,
  wrench: `<path d="M14.500 6.500a4 4 0 0 0 4.800 5l-8.300 8.300a2.200 2.200 0 0 1-3-3l8.300-8.300a4 4 0 0 0-1.800-2z" ${IC_F}/>`,
  unlock: `<rect x="5" y="11" width="14" height="9.500" rx="2.200" ${IC_F}/><path d="M8 11V8a4 4 0 0 1 7.700-1.500"/>`,
};
function Icone({ nome, size = 22, color = "currentColor", sw = 1.8, style }) {
  const miolo = ICONES[nome];
  if (!miolo) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ color, flexShrink: 0, display: "inline-block", verticalAlign: "middle", ...style }}
      dangerouslySetInnerHTML={{ __html: miolo }} />
  );
}
// Marca da Klaco: o sol (desenhado, não emoji).
function Sol({ size = 28, cor = "#F59E0B" }) {
  const raios = [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="12" y1="2.6" x2="12" y2="5.4" transform="rotate(${a} 12 12)"/>`).join("");
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="1.9" strokeLinecap="round"
      aria-hidden="true" style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}
      dangerouslySetInnerHTML={{ __html: `<circle cx="12" cy="12" r="4.1" fill="${cor}"/>${raios}` }} />
  );
}
// Os dados dos utilizadores guardam o emoji como texto (formato JSONB que não se altera):
// este mapa mostra o ícone correspondente. Emojis desconhecidos não aparecem (ou usam `fallback`).
const EMOJI_ICONE = {
  "🏠": "home", "✨": "sparkle", "💎": "gem", "🌱": "sprout", "💡": "bulb", "🔥": "flame", "🦅": "flag",
  "🎁": "gift", "💰": "award", "🏖": "sun", "🎄": "tree", "💼": "briefcase", "🛒": "cart", "💧": "drop",
  "⛽": "fuel", "🚕": "car", "🚗": "car", "📶": "wifi", "📱": "phone", "💊": "pill", "📚": "book", "📖": "book",
  "🏢": "building", "🏗": "building", "🧹": "sparkle", "🌳": "tree", "🛡": "shield", "🍽": "utensils", "☕": "cup",
  "👗": "shirt", "💪": "dumbbell", "🎭": "ticket", "🎬": "film", "✂": "scissors", "🏥": "cross", "🧘": "heart",
  "✈": "plane", "🏦": "bank", "📈": "trend", "💵": "globe", "🎓": "cap", "🥇": "medal", "💍": "gem", "🎯": "target",
  "🏷": "tag", "📝": "pencil", "📅": "calendar", "📊": "chart", "📉": "trendDown", "🔴": "alertCircle", "⚠": "alert",
  "🔔": "bell", "✅": "checkCircle", "❌": "xCircle", "⏳": "hourglass", "🧾": "list", "🛠": "wrench", "💬": "chat",
  "⭐": "star", "👤": "user", "🤝": "users", "🚪": "logout", "📣": "megaphone", "⚙": "sliders", "🌅": "sun",
  "🔓": "unlock", "🎉": "award", "🤖": "phone", "📲": "phone", "📸": "camera", "👆": "fingerprint", "🔄": "refresh",
};
function Emo({ e, size = 22, color = "currentColor", fallback = null, style }) {
  const chave = EMOJI_ICONE[String(e || "").replace(/\uFE0F/g, "")] || fallback;
  return chave ? <Icone nome={chave} size={size} color={color} style={style} /> : null;
}

// ── Datas em Africa/Luanda (evita diferenças entre UTC, navegador e servidor) ───
const FUSO_ANGOLA = "Africa/Luanda";
// Devolve o dia (AAAA-MM-DD) em Luanda. Aceita data simples ou timestamp.
function dataLuanda(valor) {
  if (!valor) return null;
  const txt = String(valor);
  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) return txt;
  const d = new Date(txt);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_ANGOLA, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
const hojeLuanda = () => dataLuanda(new Date().toISOString());
// Dias de calendário de a até b (ambos AAAA-MM-DD).
function diasEntreDatas(a, b) {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}
const diasDesdeLuanda = (valor) => { const ini = dataLuanda(valor); return ini ? Math.max(0, diasEntreDatas(ini, hojeLuanda())) : 0; };
// Subscrição paga válida: estado "ativo" E validade (acesso_ate, inclusiva) não anterior a hoje em Luanda.
const acessoPagoValido = (estado, acessoAte) => { const ate = dataLuanda(acessoAte); return estado === "ativo" && !!ate && ate >= hojeLuanda(); };
const acessoExpirado = (acessoAte) => { const ate = dataLuanda(acessoAte); return !!ate && ate < hojeLuanda(); };

// ── MOTOR FINANCEIRO (uma única origem para o dashboard, categorias, gráficos e lembrete) ──
// Regras:
//  • O dinheiro disponível parte do que foi efectivamente recebido: saldo transportado dos ciclos
//    anteriores (por categoria) + salário do ciclo em curso + entradas extra do ciclo, menos as
//    despesas do ciclo e a poupança reservada para objectivos.
//  • Cada lançamento conta UMA vez: pertence ao ciclo em curso se a data for igual ou posterior a
//    dataRecebimento; os anteriores já ficaram reflectidos no saldo transportado.
//  • "Podes gastar hoje" usa SÓ Necessidades e Qualidade de Vida. O Investimento nunca entra.
//  • Um défice numa categoria de consumo não é escondido: desconta na disponibilidade total.
//  • O saldo real (as três categorias) e o limite diário são indicadores diferentes.
//  • Dias: do dia de hoje até à véspera do próximo pagamento. No último dia (ou enquanto o novo
//    pagamento não for confirmado) divide-se por 1: nunca por zero.
const IDS_CATS = ["necessidades", "qualidade", "investimento"];
const CATS_CONSUMO = ["necessidades", "qualidade"];
const numSeguro = (v) => { const n = typeof v === "number" ? v : parseFloat(v); return Number.isFinite(n) ? n : 0; };
const arred2 = (n) => Math.round(numSeguro(n) * 100) / 100;
const soData = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) ? v.slice(0, 10) : null;
// Mesmo dia do mês seguinte (ajustado ao último dia quando o mês é mais curto).
function mesSeguinte(dataIso, diaAlvo) {
  const [a, m, d] = dataIso.split("-").map(Number);
  const ano = m === 12 ? a + 1 : a, mes = m === 12 ? 1 : m + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const dia = Math.min(Math.max(1, Math.round(numSeguro(diaAlvo)) || d), ultimo);
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}
function diaAnterior(dataIso) {
  const [a, m, d] = dataIso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);
}

// Reforços manuais do período actual (dados.movimentosObjectivos, escritos só pela RPC do servidor). Um movimento só é
// válido com: id, tipo «reforco_manual», categoria registada (uma das três), valor numérico positivo e período igual
// ao dataRecebimento actual; cada id conta uma vez (a primeira ocorrência). A categoria é a do próprio movimento
// (m.categoria), por isso não depende de o objectivo ainda existir nem de ter mudado de categoria.
function movimentosReforcoPeriodo(st) {
  const periodo = soData(st && st.dataRecebimento);
  if (!periodo) return [];
  const vistos = new Set();
  return (Array.isArray(st.movimentosObjectivos) ? st.movimentosObjectivos : []).filter(m => {
    if (!m || typeof m !== "object" || m.id === undefined || m.id === null || m.id === "") return false;
    const chave = String(m.id);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return m.tipo === "reforco_manual" && soData(m.periodo) === periodo && IDS_CATS.includes(m.categoria)
      && typeof m.valor === "number" && Number.isFinite(m.valor) && m.valor > 0;
  });
}

function calcularFinancas(state, hoje = hojeLuanda()) {
  const st = state || {};
  const pct = {};
  IDS_CATS.forEach(c => { pct[c] = Math.max(0, numSeguro((st.pct || DEFAULT_PCT)[c])); });
  const inicio = soData(st.dataRecebimento) || hoje;
  const fim = soData(st.proximoPagamento) || inicio;
  const diasAteFim = diasEntreDatas(hoje, fim);
  // "Comecei agora": o salário indicado é uma expectativa até o 1.º pagamento ser confirmado.
  const aguardaPrimeiroPagamento = !!st.semEntradaInicial;
  const salario = aguardaPrimeiroPagamento ? 0 : Math.max(0, numSeguro(st.salario));
  const cicloTerminado = diasAteFim <= 0;          // chegou o dia do pagamento: falta confirmar
  const dias = Math.max(1, diasAteFim);            // nunca zero, nunca negativo

  const noCiclo = (item) => { const d = soData(item && item.data); return !d || d >= inicio; };
  const despesasCiclo = (Array.isArray(st.despesas) ? st.despesas : []).filter(noCiclo);
  const entradasCiclo = (Array.isArray(st.entradasExtra) ? st.entradasExtra : []).filter(noCiclo);
  const extras = entradasCiclo.reduce((t, e) => t + numSeguro(e && e.valor), 0);
  const objectivos = Array.isArray(st.objectivos) ? st.objectivos : [];

  // Reforços manuais do período actual: descontam-se do saldo da categoria registada no próprio movimento, além da
  // reserva mensal. O campo «acumulado» NÃO é descontado aqui: é só o progresso do objectivo.
  const reforcosCat = {}, reforcosObjectivo = {};
  if (!aguardaPrimeiroPagamento) {
    movimentosReforcoPeriodo(st).forEach(m => {
      reforcosCat[m.categoria] = (reforcosCat[m.categoria] || 0) + m.valor;
      const idObj = m.objectivo_id !== undefined ? m.objectivo_id : (m.objetivo_id !== undefined ? m.objetivo_id : m.objectivoId);
      if (idObj !== undefined && idObj !== null) reforcosObjectivo[idObj] = (reforcosObjectivo[idObj] || 0) + m.valor;
    });
  }

  const cats = {};
  IDS_CATS.forEach(c => {
    const transportado = numSeguro(st.saldoTransportado && st.saldoTransportado[c]);
    const doPeriodo = (salario + extras) * pct[c] / 100;       // salário e entradas extra seguem as percentagens
    const gasto = despesasCiclo.filter(d => d && d.categoria === c).reduce((t, d) => t + numSeguro(d.valor), 0);
    const reservado = aguardaPrimeiroPagamento ? 0
      : objectivos.filter(o => o && o.categoria === c).reduce((t, o) => t + numSeguro(o.poupancaMensal), 0);
    const reforcos = numSeguro(reforcosCat[c]);
    const orcamento = transportado + doPeriodo;
    const disponivel = orcamento - gasto - reservado - reforcos;
    cats[c] = {
      transportado: arred2(transportado), doPeriodo: arred2(doPeriodo), orcamento: arred2(orcamento),
      gasto: arred2(gasto), reservado: arred2(reservado), reforcos: arred2(reforcos), comprometido: arred2(reservado + reforcos),
      disponivel: arred2(disponivel),
      consumo: CATS_CONSUMO.includes(c),
      hoje: CATS_CONSUMO.includes(c) ? arred2(disponivel / dias) : null,
    };
  });
  const disponivelConsumo = CATS_CONSUMO.reduce((t, c) => t + cats[c].disponivel, 0);
  const saldoReal = IDS_CATS.reduce((t, c) => t + cats[c].disponivel, 0);

  // Quantos pagamentos já deviam ter chegado e ainda não foram confirmados.
  let porConfirmar = 0;
  if (cicloTerminado) {
    const diaPag = numSeguro(st.diaPagamento) || Number(fim.slice(8, 10));
    let d = fim;
    while (d <= hoje && porConfirmar < 24) { porConfirmar++; d = mesSeguinte(d, diaPag); }
  }
  return {
    hoje, inicio, fim, dias, diasAteFim, cicloTerminado, porConfirmar, aguardaPrimeiroPagamento,
    pct, salario: arred2(salario), extras: arred2(extras), cats, despesasCiclo, entradasCiclo,
    totalGasto: arred2(IDS_CATS.reduce((t, c) => t + cats[c].gasto, 0)),
    totalReservado: arred2(IDS_CATS.reduce((t, c) => t + cats[c].reservado, 0)),
    totalReforcos: arred2(IDS_CATS.reduce((t, c) => t + cats[c].reforcos, 0)),
    totalComprometido: arred2(IDS_CATS.reduce((t, c) => t + cats[c].comprometido, 0)),
    reforcosObjectivo,
    disponivelConsumo: arred2(disponivelConsumo),
    saldoReal: arred2(saldoReal),
    limiteDiario: arred2(disponivelConsumo / dias),
  };
}

// Fecha o ciclo terminado e abre o seguinte, depois de a pessoa confirmar que recebeu.
// • O que sobrou (ou faltou) em cada categoria passa para a MESMA categoria: não é redistribuído.
// • O novo salário entra uma única vez: se o ciclo já foi fechado (refresh, outro aparelho), não faz nada.
// • Não apaga despesas nem entradas: ficam no histórico, fora das contas do novo ciclo pela data.
// • Fecha UM ciclo de cada vez; se houver vários pagamentos por confirmar, a pergunta repete-se.
function fecharCiclo(state, opcoes = {}, hoje = hojeLuanda()) {
  const fin = calcularFinancas(state, hoje);
  if (!state || !state.setup || !fin.cicloTerminado) return state;
  const inicio = fin.inicio;
  const novoInicio = fin.fim < inicio ? inicio : fin.fim;
  const historico = Array.isArray(state.historicoPeriodos) ? state.historicoPeriodos : [];

  const dentro = (item) => { const d = soData(item && item.data); return !d || (d >= inicio && d < novoInicio); };
  const despesas = Array.isArray(state.despesas) ? state.despesas : [];
  const entradas = Array.isArray(state.entradasExtra) ? state.entradasExtra : [];
  const extras = entradas.filter(dentro).reduce((t, e) => t + numSeguro(e && e.valor), 0);
  const saldoTransportado = {}, gastoPorCat = {};
  IDS_CATS.forEach(c => {
    const gasto = despesas.filter(d => d && d.categoria === c && dentro(d)).reduce((t, d) => t + numSeguro(d.valor), 0);
    gastoPorCat[c] = arred2(gasto);
    saldoTransportado[c] = arred2(fin.cats[c].transportado + (fin.salario + extras) * fin.pct[c] / 100 - gasto - fin.cats[c].comprometido);
  });

  // Lançamentos antigos sem data ficam com a véspera do novo ciclo, para não voltarem a ser contados.
  const vespera = diaAnterior(novoInicio);
  const carimbar = (lista) => lista.map(i => (i && !soData(i.data)) ? { ...i, data: vespera } : i);

  const diaEscolhido = soData(opcoes.proximoPagamento) && opcoes.proximoPagamento > novoInicio ? Number(opcoes.proximoPagamento.slice(8, 10)) : 0;
  const diaPagamento = diaEscolhido || numSeguro(state.diaPagamento) || Number(novoInicio.slice(8, 10));
  const proximoPagamento = diaEscolhido ? soData(opcoes.proximoPagamento) : mesSeguinte(novoInicio, diaPagamento);
  const salarioNovo = numSeguro(opcoes.salario) > 0 ? numSeguro(opcoes.salario) : Math.max(0, numSeguro(state.salario));

  return {
    ...state,
    despesas: carimbar(despesas),
    entradasExtra: carimbar(entradas),
    salario: salarioNovo,
    dataRecebimento: novoInicio,
    proximoPagamento,
    diaPagamento,
    saldoTransportado,
    semEntradaInicial: false,
    periodoSalarioConfirmado: novoInicio,
    historicoPeriodos: [...historico, {
      inicio, fim: novoInicio, salario: fin.salario, extras: arred2(extras),
      totalGasto: arred2(IDS_CATS.reduce((t, c) => t + gastoPorCat[c], 0)), gastoPorCat,
      saldoFinal: saldoTransportado, fechadoEm: hoje,
    }].slice(-36),
  };
}

// Edição dos dados financeiros nas Definições («Os meus dados»): rendimento, datas e percentagens.
// • Actualiza só o ciclo em curso. Não apaga nem altera despesas, entradas, histórico de períodos,
//   saldos transportados nem os objectivos (o histórico anterior fica como está).
// • diaPagamento acompanha a data do próximo pagamento (usado para os pagamentos seguintes).
// • Se a data do último pagamento mudou (só possível antes de existir um período fechado), o identificador do
//   período mudou: o salário já confirmado e a acumulação automática dos objectivos acompanham a nova data,
//   para não pedir nova confirmação nem somar outra vez a poupança do mesmo período.
function aplicarEdicaoDados(prev, data) {
  const base = prev || {};
  const d = data || {};
  const novo = { ...base, ...d };
  if (d.pct) {
    const p = {};
    IDS_CATS.forEach(c => { p[c] = Math.max(0, Math.round(numSeguro(d.pct[c]))); });
    novo.pct = p;
  }
  const proxAntes = soData(base.proximoPagamento), proxDepois = soData(d.proximoPagamento);
  if (proxDepois && proxDepois !== proxAntes) novo.diaPagamento = Number(proxDepois.slice(8, 10));
  const recAntes = soData(base.dataRecebimento), recDepois = soData(d.dataRecebimento);
  // Primeiro rendimento recebido (estava «Em breve»): o período financeiro passa a começar na data do recebimento e fica
  // confirmado. Os objectivos não se mexem: acumulam no novo período, como acontece ao confirmar o primeiro pagamento.
  const primeiroRecebimento = !!base.semEntradaInicial && d.semEntradaInicial === false;
  if (primeiroRecebimento) {
    novo.semEntradaInicial = false;
    if (recDepois) novo.periodoSalarioConfirmado = recDepois;
  } else if (recDepois && recAntes && recDepois !== recAntes) {
    if (base.periodoSalarioConfirmado === base.dataRecebimento) novo.periodoSalarioConfirmado = d.dataRecebimento;
    if (Array.isArray(base.objectivos)) {
      novo.objectivos = base.objectivos.map(g => (g && g.ultimoPeriodoAuto === base.dataRecebimento) ? { ...g, ultimoPeriodoAuto: d.dataRecebimento } : g);
    }
  }
  return novo;
}

// Validação das datas e valores da edição. Devolve a mensagem de erro ou null. Os períodos já fechados
// protegem-se: com histórico, a data do último pagamento não se altera aqui (o lançamento das datas
// entre períodos deixaria de contar ou contaria duas vezes).
function validarEdicaoDatas(state, { dataRecebimento, proximoPagamento, primeiroRecebimento = false }, hoje = hojeLuanda()) {
  const rec = soData(dataRecebimento), prox = soData(proximoPagamento);
  if (!rec || !prox) return "Indica as duas datas.";
  if (primeiroRecebimento) { // «Em breve» → recebido: a data do recebimento é a de hoje ou anterior; o próximo pagamento é futuro
    if (rec > hoje) return "A data em que recebeste não pode ser no futuro.";
    if (prox <= rec) return "O próximo pagamento tem de ser depois do recebimento.";
    if (prox <= hoje) return "A data do próximo pagamento tem de ser no futuro.";
    return null;
  }
  const temHistorico = Array.isArray(state.historicoPeriodos) && state.historicoPeriodos.length > 0;
  const recMudou = rec !== soData(state.dataRecebimento);
  if (recMudou && movimentosReforcoPeriodo(state).length > 0) return "Não podes alterar a data de início do ciclo enquanto existirem reforços de objectivos neste período.";
  const proxMudou = prox !== soData(state.proximoPagamento);
  if (recMudou && temHistorico) return "O período actual já começou; esta data não se altera aqui.";
  if (recMudou && rec > hoje) return "A data do último pagamento não pode ser no futuro.";
  if (prox <= rec) return "O próximo pagamento tem de ser depois do último.";
  if (proxMudou && prox <= hoje) return "A data do próximo pagamento tem de ser no futuro.";
  return null;
}

// Aplica ao estado local o resultado de um reinício confirmado pelo servidor. O servidor é a fonte oficial: o estado passa a ser exactamente o que o servidor devolveu (sobre os valores por
// omissão), por isso uma propriedade ausente no servidor NÃO recupera um valor antigo do cache. Do estado local só
// se mantêm os campos que não vivem em perfis.dados (assinatura, trial, sessão) e a revisão confirmada.
const CAMPOS_SO_LOCAIS = ["estadoConta", "acessoAte", "planoAtivo", "trialInicio", "conta", "email"];
function aplicarReinicioLocal(prev, dadosServidor, revisao) {
  const srv = dadosServidor && typeof dadosServidor === "object" ? dadosServidor : {};
  const novo = { ...INIT, ...srv, revisaoFinanceira: Math.max(0, Math.floor(Number(revisao) || 0)) };
  CAMPOS_SO_LOCAIS.forEach(k => { if (prev && prev[k] !== undefined) novo[k] = prev[k]; });
  if (!novo.nome && prev && prev.nome) novo.nome = prev.nome;
  // Guias vistos só sobem (nunca recuam): se algum foi visto nesta sessão e ainda não chegou ao servidor, não reaparece.
  const gv = { ...(srv.guiasVisualizados && typeof srv.guiasVisualizados === "object" ? srv.guiasVisualizados : {}) };
  const gl = prev && prev.guiasVisualizados && typeof prev.guiasVisualizados === "object" ? prev.guiasVisualizados : {};
  Object.keys(gl).forEach(k => { gv[k] = Math.max(Number(gv[k]) || 0, Number(gl[k]) || 0); });
  novo.guiasVisualizados = gv;
  return novo;
}

// ── Notificações (tabela public.notificacoes; só leitura do utilizador + marcar como lida) ──
const dataNotif = (n) => new Date(n.criada_em || n.criado_em || n.created_at || 0).getTime() || 0;

// Devolve a lista (mais recentes primeiro) ou null se falhar (para não apagar a lista já mostrada).
async function carregarNotificacoes(userId) {
  try {
    const { data, error } = await supabase.from("notificacoes").select("*").limit(100);
    if (error) { console.error("carregarNotificacoes:", error.message); return null; }
    // A RLS já limita às do utilizador; por precaução, se a linha trouxer user_id tem de ser o dele.
    return (data || []).filter(n => !n.user_id || n.user_id === userId).sort((a, b) => dataNotif(b) - dataNotif(a));
  } catch (e) { console.error("carregarNotificacoes:", e); return null; }
}

// Atualiza APENAS lida e lida_em, e só nas que ainda não estão lidas (não repõe lida_em já existente).
async function marcarNotificacoesLidas(ids) {
  if (!ids || ids.length === 0) return true;
  try {
    const { error } = await supabase.from("notificacoes")
      .update({ lida: true, lida_em: new Date().toISOString() })
      .in("id", ids)
      .or("lida.is.null,lida.eq.false");
    if (error) { console.error("marcarNotificacoesLidas:", error.message); return false; }
    return true;
  } catch (e) { console.error("marcarNotificacoesLidas:", e); return false; }
}

// Gera os lembretes do utilizador autenticado (Edge Function gerar-lembretes). O servidor identifica
// o utilizador pelo token; aqui envia-se explicitamente dry_run:false. Erros nunca bloqueiam a app.
// Resposta: criadas, duplicadas, ignoradas e adiadas são todos resultados normais (números ou listas); só um erro é falha.
const contagemMotor = (v) => (Array.isArray(v) ? v.length : (Number.isFinite(Number(v)) ? Number(v) : 0));
async function executarGerarLembretes() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return null;
    const { data, error } = await supabase.functions.invoke("gerar-lembretes", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: { dry_run: false },
    });
    if (error) { console.error("gerar-lembretes:", error.message || error); return null; }
    const d = data && typeof data === "object" ? data : {};
    return { criadas: contagemMotor(d.criadas), duplicadas: contagemMotor(d.duplicadas), ignoradas: contagemMotor(d.ignoradas), adiadas: contagemMotor(d.adiadas) };
  } catch (e) { console.error("gerar-lembretes:", e); return null; }
}

// ── Termos de Uso: aceitação registada no servidor ────────────────────────────
// A data NUNCA é enviada pelo navegador: a RPC public.aceitar_termos grava now() do servidor e a
// versão aceite; as colunas termos_aceites_em/termos_versao não são escritas directamente pelo cliente.
// (SQL: supabase/sql-para-revisao/20261116090000_termos_aceitacao.sql e 20261117170000_termos_aceitacao_todos.sql.)
const CHAVE_TERMOS_PENDENTE = "klaco_termos_pendente";
// Devolve { ok, codigo }. O servidor só aceita a versão vigente (codigo "versao_nao_vigente" se não for).
async function aceitarTermos(versao = LEGAL_VERSAO) {
  try {
    const { data, error } = await supabase.rpc("aceitar_termos", { p_versao: versao });
    if (error) { console.error("aceitar_termos:", error.message); return { ok: false, codigo: "erro" }; }
    if (data?.ok !== true) { console.error("aceitar_termos:", data?.codigo || data); return { ok: false, codigo: data?.codigo || "erro" }; }
    return { ok: true, codigo: data?.ja_aceite ? "ja_aceite" : "aceite" };
  } catch (e) { console.error("aceitar_termos:", e); return { ok: false, codigo: "erro" }; }
}
// O visto dado no registo fica pendente até existir sessão (depois do código de confirmação).
// Se a versão marcada já não for a vigente, o pedido é descartado e a confirmação é feita no ecrã
// de aceitação com a versão vigente.
async function registarAceitacaoPendente() {
  let versao = null;
  try { versao = window.localStorage.getItem(CHAVE_TERMOS_PENDENTE); } catch (e) {}
  if (!versao) return;
  const r = await aceitarTermos(versao);
  if (r.ok || r.codigo === "versao_nao_vigente" || r.codigo === "versao_invalida") {
    try { window.localStorage.removeItem(CHAVE_TERMOS_PENDENTE); } catch (e) {}
  }
}
// Texto de uma versão legal gravado no Supabase (versões futuras). Só é aceite se tiver o formato
// de src/legal.js (termos, reembolso e seguranca com seccoes). Devolve null se não houver.
async function conteudoTermos(versao) {
  try {
    const { data, error } = await supabase.rpc("termos_conteudo", { p_versao: versao });
    if (error || data?.ok !== true) { console.error("termos_conteudo:", error?.message || data?.codigo); return null; }
    const c = data.conteudo;
    const valido = c && ORDEM_DOCS_LEGAIS.every(id => c[id] && c[id].titulo && Array.isArray(c[id].seccoes));
    return valido ? c : null;
  } catch (e) { console.error("termos_conteudo:", e); return null; }
}
// Pergunta ao servidor qual é a versão legal vigente e se este utilizador já a aceitou.
// Devolve null se falhar ou se a resposta estiver incompleta: quem chama trata isso como erro
// (nunca como aceite).
async function estadoTermos() {
  try {
    const { data, error } = await supabase.rpc("termos_estado");
    if (error) { console.error("termos_estado:", error.message); return null; }
    if (data?.ok !== true || typeof data.obrigatorio !== "boolean" || typeof data.aceite !== "boolean") return null;
    if (data.obrigatorio && !data.versao_atual) return null;
    return data;
  } catch (e) { console.error("termos_estado:", e); return null; }
}

// ══ Pagamentos BAI Paga, condição de acesso e convites (contratos do backend; nada aqui decide acesso) ═══════════
// O frontend só PEDE e MOSTRA. Referências, valores, estados, confirmações, recompensas e acesso vêm do servidor.
// As funções internas (webhook, reconciliação, bai_paga_*) nunca são chamadas daqui. Sem service_role nem segredos.
const objetoOuNulo = (x) => {
  if (typeof x === "string") { try { x = JSON.parse(x); } catch (e) { return null; } }
  if (Array.isArray(x)) x = x[0];
  return x && typeof x === "object" && !Array.isArray(x) ? x : null;
};
async function sessaoAtual() {
  try { const { data: { session } } = await supabase.auth.getSession(); return session || null; } catch (e) { return null; }
}
// Edge Function com a sessão autenticada. Lê com segurança o corpo de erro (HTTP 4xx/5xx): {ok, status, dados, rede, uid}.
// rede=true quando não houve resposta HTTP (timeout, sem ligação): o resultado é INCERTO, não uma recusa.
async function chamarEdge(nome, corpo) {
  const sessao = await sessaoAtual();
  if (!sessao || !sessao.access_token) return { ok: false, semSessao: true, status: null, dados: null, rede: false, uid: null };
  const uid = sessao.user && sessao.user.id;
  try {
    const { data, error } = await supabase.functions.invoke(nome, { headers: { Authorization: `Bearer ${sessao.access_token}` }, body: corpo || {} });
    if (!error) return { ok: true, status: 200, dados: objetoOuNulo(data), rede: false, uid };
    const ctx = error.context;
    if (ctx && typeof ctx.status === "number") {
      let dados = null;
      try { dados = objetoOuNulo(typeof ctx.text === "function" ? await ctx.text() : null); } catch (e) {}
      return { ok: false, status: ctx.status, dados, rede: false, uid };
    }
    return { ok: false, status: null, dados: null, rede: true, uid };
  } catch (e) { return { ok: false, status: null, dados: null, rede: true, uid }; }
}
// RPC com a sessão autenticada: {ok, dados, erro, codigo, rede, uid}. Um erro SEM código é falha de comunicação.
async function chamarRpc(nome, args) {
  const sessao = await sessaoAtual();
  if (!sessao) return { ok: false, semSessao: true, rede: false, uid: null };
  const uid = sessao.user && sessao.user.id;
  try {
    const { data, error } = await supabase.rpc(nome, args || {});
    if (error) return { ok: false, erro: error.message || String(error), codigo: error.code || null, rede: !error.code, uid };
    return { ok: true, dados: data, uid };
  } catch (e) { return { ok: false, erro: String((e && e.message) || e), codigo: null, rede: true, uid }; }
}

// ── Notificações Web Push ─────────────────────────────────────────────────────
// O backend gere dispositivos, consentimento e envio; a app só activa/desactiva e regista este navegador.
// As preferências Push vivem SÓ nas RPCs próprias (nunca em perfis.dados). Os metadados locais (a quem pertence a
// subscrição deste navegador) ficam em localStorage associados ao utilizador autenticado.
const WP_CHAVE_DONO = "klaco_webpush_dono";
const WP_CHAVE_PEND = (uid) => `klaco_webpush_pend:${uid}`;
const wpVapid = () => process.env.REACT_APP_VAPID_PUBLIC_KEY || "";
const wpSuportado = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const wpEIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const wpInstalada = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
function wpChaveParaBytes(b64url) {
  const b64 = String(b64url).trim().replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(b64url).trim().length / 4) * 4, "=");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bytes.length !== 65 || bytes[0] !== 4) throw new Error("chave VAPID inválida");
  return bytes;
}
// A subscrição existente só é nossa se foi criada com a chave pública VAPID actual (se o navegador não a revelar, aceita-se).
function wpChaveCompativel(sub, bytes) {
  try {
    const k = sub && sub.options && sub.options.applicationServerKey;
    if (!k || !bytes) return true;
    const a = new Uint8Array(k);
    return a.length === bytes.length && a.every((v, i) => v === bytes[i]);
  } catch (e) { return true; }
}
const wpLerDono = () => { try { const o = JSON.parse(window.localStorage.getItem(WP_CHAVE_DONO) || "null"); return o && typeof o.uid === "string" ? o : null; } catch (e) { return null; } };
const wpGravarDono = (o) => { try { window.localStorage.setItem(WP_CHAVE_DONO, JSON.stringify(o)); return true; } catch (e) { return false; } };
const wpLimparDono = () => { try { window.localStorage.removeItem(WP_CHAVE_DONO); } catch (e) {} };
// Dispositivos registados no servidor cuja desactivação ficou por fazer (sem sessão ou sem ligação): resolvem-se quando
// essa mesma conta volta a ter sessão. Nunca se usam com outra conta.
const wpPendLer = (uid) => { try { const l = JSON.parse(window.localStorage.getItem(WP_CHAVE_PEND(uid)) || "[]"); return Array.isArray(l) ? l.filter(x => x != null).map(String) : []; } catch (e) { return []; } };
const wpPendGravar = (uid, lista) => { try { if (lista.length) window.localStorage.setItem(WP_CHAVE_PEND(uid), JSON.stringify(lista)); else window.localStorage.removeItem(WP_CHAVE_PEND(uid)); } catch (e) {} };
const wpPendAdd = (uid, id) => { if (!uid || id == null) return; const l = wpPendLer(uid); if (!l.includes(String(id))) { l.push(String(id)); wpPendGravar(uid, l); } };
const wpPendRemover = (uid, id) => wpPendGravar(uid, wpPendLer(uid).filter(x => x !== String(id)));

// Operações sobre a subscrição deste navegador executam-se uma de cada vez (nesta página e, com Web Locks, entre separadores).
// wpEpoca sobe quando a conta muda ou termina sessão: operações iniciadas pela conta anterior abandonam-se.
let wpCadeia = Promise.resolve();
let wpEpoca = 0;
let wpUidAtual;
const WP_CHAVE_TRANCA = "klaco_webpush_tranca";
const WP_TAB = Math.random().toString(36).slice(2) + Date.now().toString(36);
// Sem Web Locks não há exclusão garantida entre separadores. Usa-se uma «tranca com validade» em localStorage (escrever,
// esperar e confirmar), que reduz mas não elimina a corrida; por isso as operações de activação são ESTRITAS: se a tranca
// está com outro separador (ou se não é possível verificá-la) recusam-se, em vez de assumir que estão protegidas.
// As operações destrutivas (cancelar, desactivar) são idempotentes e verificam identidade, época e endpoint.
const wpTrancaLer = () => { try { return JSON.parse(window.localStorage.getItem(WP_CHAVE_TRANCA) || "null"); } catch (e) { return undefined; } };
const wpTrancaMinha = () => { const t = wpTrancaLer(); return !!(t && t.id === WP_TAB); };
function wpTrancaTentar() {                       // true = escrita feita, false = ocupada por outro separador, null = armazenamento indisponível
  try {
    const t = wpTrancaLer();
    if (t === undefined) return null;
    if (t && t.id !== WP_TAB && Number(t.ate) > Date.now()) return false;
    window.localStorage.setItem(WP_CHAVE_TRANCA, JSON.stringify({ id: WP_TAB, ate: Date.now() + 30000 }));
    return true;
  } catch (e) { return null; }
}
const wpTrancaLargar = () => { try { if (wpTrancaMinha()) window.localStorage.removeItem(WP_CHAVE_TRANCA); } catch (e) { /* expira sozinha */ } };
async function wpTrancaObter(estrito) {
  const limite = Date.now() + (estrito ? 0 : 2000);
  for (;;) {
    const r = wpTrancaTentar();
    if (r === null) return { ok: !estrito, tem: false };
    if (r === true) { await wpEspera(60); if (wpTrancaMinha()) return { ok: true, tem: true }; }
    if (Date.now() >= limite) return { ok: !estrito, tem: false };
    await wpEspera(150);
  }
}
// Devolve o resultado de fn; com opcoes.estrito devolve { ocupadoOutroSeparador: true } se não se conseguir exclusão.
function wpSerie(fn, opcoes) {
  const estrito = !!(opcoes && opcoes.estrito);
  const correr = async () => {
    if (typeof navigator !== "undefined" && navigator.locks && navigator.locks.request) return navigator.locks.request("klaco-webpush", () => fn());
    const t = await wpTrancaObter(estrito);
    if (!t.ok) return { ocupadoOutroSeparador: true };
    try { return await fn(); } finally { if (t.tem) wpTrancaLargar(); }
  };
  const p = wpCadeia.then(correr, correr);
  wpCadeia = p.catch(() => {});
  return p;
}
const wpEspera = (ms, valor) => new Promise(r => setTimeout(() => r(valor), ms));
// Registo do Service Worker (já feito em index.html); não espera indefinidamente.
async function wpRegisto() {
  if (!wpSuportado()) return null;
  try { return await Promise.race([navigator.serviceWorker.ready, wpEspera(5000, null)]); } catch (e) { return null; }
}
// Três resultados distintos: "ausente" (confirmado), "existe" ou "indisponivel" (não foi possível consultar).
async function wpSubscricaoLocal() {
  if (!wpSuportado()) return { estado: "ausente", sub: null, reg: null };
  const reg = await wpRegisto();
  if (!reg) return { estado: "indisponivel", sub: null, reg: null };
  try {
    const sub = await reg.pushManager.getSubscription();
    return sub ? { estado: "existe", sub, reg } : { estado: "ausente", sub: null, reg };
  } catch (e) { return { estado: "indisponivel", sub: null, reg }; }
}
// Cancela a subscrição deste navegador e confirma. NÃO usa a série (para usar dentro dela). aplica(dono) decide, com os
// metadados actuais, se esta operação ainda se aplica. Os metadados só se apagam se eram desta subscrição (ou se não há
// nenhuma). Devolve { ok, estado }: ok=true só com ausência confirmada.
async function wpCancelarSemSerie(aplica, endpointEsperado) {
  const dono = wpLerDono();
  if (aplica && !aplica(dono)) return { ok: true, saltou: true, estado: "saltou" };
  const c = await wpSubscricaoLocal();
  if (c.estado === "indisponivel") return { ok: false, estado: c.estado };
  if (c.estado === "existe") {
    // Só se cancela a subscrição que se esperava (outra, criada entretanto, não se toca).
    if (endpointEsperado !== undefined && c.sub.endpoint !== endpointEsperado) return { ok: true, saltou: true, estado: "saltou" };
    let cancelou = false;
    try { cancelou = (await c.sub.unsubscribe()) === true; } catch (e) { cancelou = false; }
    if (!cancelou) return { ok: false, estado: "existe" };
    const depois = await wpSubscricaoLocal();      // confirma que já não há subscrição
    if (depois.estado !== "ausente") return { ok: false, estado: depois.estado };
    const d2 = wpLerDono();
    if (d2 && d2.endpoint === c.sub.endpoint) wpLimparDono();
    return { ok: true, estado: "cancelada", endpoint: c.sub.endpoint };
  }
  if (dono) wpLimparDono();                          // sem subscrição: metadados órfãos
  return { ok: true, estado: "ausente" };
}
// Cancelamento que pode correr atrasado (fim/mudança de sessão): na entrada fixa a época da sessão e o endpoint
// registado; dentro da série só executa se a época e a subscrição continuarem a ser as mesmas e se aplica(dono) ainda
// valer. Uma operação da sessão anterior nunca cancela a subscrição da conta seguinte.
function wpCancelarSeguro({ aplica, pendenciaUid }) {
  const epoca = wpEpoca;
  const donoIni = wpLerDono();
  if (pendenciaUid !== undefined && donoIni && donoIni.dispositivoId != null && aplica(donoIni)) wpPendAdd(donoIni.uid, donoIni.dispositivoId); // se não houver sessão para o desactivar no servidor, fica por fazer para essa conta
  const endpoint = donoIni ? donoIni.endpoint : undefined;
  return wpSerie(async () => {
    if (epoca !== wpEpoca) return { ok: true, saltou: true, estado: "saltou" };
    const d = wpLerDono();
    if (endpoint !== undefined && (!d || d.endpoint !== endpoint || (donoIni && d.uid !== donoIni.uid))) return { ok: true, saltou: true, estado: "saltou" };
    return wpCancelarSemSerie(aplica, endpoint);
  });
}
// RPC com a identidade confirmada ANTES de executar (a sessão tem de ser a do utilizador esperado) e validação de
// erro e de data.ok. rede=true: não houve resposta fiável (resultado incerto).
async function wpRpc(nome, args, uidEsperado) {
  const s = await sessaoAtual();
  const uid = s && s.user && s.user.id;
  if (!uid || (uidEsperado && uid !== uidEsperado)) return { ok: false, semSessao: true, rede: false, codigo: null };
  let r;
  try {
    const { data, error } = await supabase.rpc(nome, args || {});
    if (error) return { ok: false, rede: !error.code, codigo: error.code || null, uid };
    r = data;
  } catch (e) { return { ok: false, rede: true, codigo: null, uid }; }
  const d = objetoOuNulo(r);
  if (!d || d.ok !== true) return { ok: false, rede: !d, codigo: (d && d.codigo) || null, dados: d || null, uid };
  return { ok: true, dados: d, uid };
}
const wpIdDispositivo = (d) => (d && (d.id !== undefined ? d.id : d.dispositivo_id !== undefined ? d.dispositivo_id : null));
const wpMesmoId = (a, b) => a != null && b != null && String(a) === String(b);
// Antes de terminar a sessão: desactiva ESTE dispositivo no servidor (sem revogar as preferências) e cancela a
// subscrição local, só se pertencer a esta conta. Com tempo limite para nunca bloquear a saída; o que ficar por fazer
// executa-se depois, sempre com a verificação do dono, e a desactivação falhada fica registada para essa conta.
async function wpAoSair(uid) {
  wpEpoca++;                                  // activações/registos em curso desta conta abandonam-se
  const desactivar = wpSerie(async () => {
    const dono = wpLerDono();
    if (uid && dono && dono.uid === uid && dono.dispositivoId != null) {
      const r = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: dono.dispositivoId }, uid);
      if (!r.ok) wpPendAdd(uid, dono.dispositivoId);
    }
  }).catch(() => {});
  await Promise.race([desactivar, wpEspera(4000)]);
  await Promise.race([wpCancelarSeguro({ aplica: d => !d || d.uid === uid }).catch(() => null), wpEspera(4000)]);
}
// Mudança de sessão detectada (onAuthStateChange). Sem sessão, ou com uma subscrição que pertence a outra conta, a
// subscrição deste navegador é cancelada; uma subscrição já desta conta nunca se toca.
function wpAoMudarSessao(uid) {
  if (uid !== wpUidAtual) { wpUidAtual = uid; wpEpoca++; }
  wpCancelarSeguro({ aplica: d => !uid || (!!d && d.uid !== uid), pendenciaUid: null }).catch(() => {});
}
// Reconcilia o estado local com o servidor (dentro da série): compensações por fazer, dispositivo desactivado
// remotamente, permissão revogada, chave VAPID diferente ou subscrição inexistente. Devolve o estado «meu».
async function wpReconciliar(uid, estado, bytes) {
  return wpSerie(async () => {
    const pend = wpPendLer(uid);
    for (const id of pend) { const r = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: id }, uid); if (r.ok) wpPendRemover(uid, id); }
    const pendIds = new Set(wpPendLer(uid));
    const dono = wpLerDono();
    const c = await wpSubscricaoLocal();
    if (c.estado === "indisponivel") return { meu: false, indef: true, dispositivoId: null, pendente: false };
    const lista = Array.isArray(estado && estado.dispositivos) ? estado.dispositivos : null;
    const servidorFiavel = !!(lista && estado.disponivel === true);
    const activosSrv = (lista || []).filter(d => d && d.activo !== false && !pendIds.has(String(wpIdDispositivo(d))));
    const perm = wpSuportado() ? Notification.permission : "unsupported";
    const meuDono = !!(dono && dono.uid === uid);
    if (!meuDono) return { meu: false, indef: false, dispositivoId: null, pendente: false };
    if (c.estado === "ausente") {
      // metadados órfãos: se o servidor ainda tem este dispositivo activo, tenta desactivá-lo
      if (dono.dispositivoId != null && activosSrv.some(d => wpMesmoId(wpIdDispositivo(d), dono.dispositivoId))) {
        const r = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: dono.dispositivoId }, uid);
        if (!r.ok) wpPendAdd(uid, dono.dispositivoId);
      }
      wpLimparDono();
      return { meu: false, indef: false, dispositivoId: null, pendente: false };
    }
    if (c.sub.endpoint !== dono.endpoint) return { meu: false, indef: false, dispositivoId: null, pendente: false }; // não é a registada: nunca se reutiliza
    const noServidor = dono.dispositivoId != null && activosSrv.some(d => wpMesmoId(wpIdDispositivo(d), dono.dispositivoId));
    const chaveOk = wpChaveCompativel(c.sub, bytes);
    const desactivadoNoServidor = servidorFiavel && dono.dispositivoId != null && !noServidor;
    if (desactivadoNoServidor || perm !== "granted" || !chaveOk) {
      if (noServidor) { const r = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: dono.dispositivoId }, uid); if (!r.ok) wpPendAdd(uid, dono.dispositivoId); }
      await wpCancelarSemSerie(d => !!d && d.uid === uid && d.endpoint === c.sub.endpoint, c.sub.endpoint);
      return { meu: false, indef: false, dispositivoId: null, pendente: false };
    }
    return { meu: true, indef: false, dispositivoId: dono.dispositivoId != null ? dono.dispositivoId : null, pendente: dono.dispositivoId == null };
  });
}

// Pagamentos
const pagConfigurar = async () => {
  const r = await chamarEdge("appypay-config-pagamentos", {});
  const d = r.dados;
  if (r.ok && d && d.sucesso !== false && typeof d.modo === "string") return { estado: "ok", dados: d, uid: r.uid };
  return { estado: "erro", dados: null, mensagem: (d && typeof d.mensagem === "string" && d.mensagem) || null, rede: r.rede, uid: r.uid };
};
const pagCriarReferencia = (plano) => chamarEdge("appypay-criar-referencia-prod", { plano }); // só o plano; o servidor decide o resto
const pagConsultar = (corpo) => chamarEdge("appypay-consultar-pagamento-prod", corpo);
// Interpreta a resposta (sucesso ou corpo de erro 202/409/503) sem a transformar num falso sucesso.
function interpretarPedido(r) {
  const d = r.dados || {};
  const pedido = d.pedido && typeof d.pedido === "object" ? d.pedido : null;
  const mensagem = typeof d.mensagem === "string" ? d.mensagem : null;
  if (r.semSessao) return { tipo: "sessao", pedido: null, mensagem: "A tua sessão terminou. Entra de novo." };
  if (r.rede || (r.status && r.status >= 500 && r.status !== 503 && !r.dados)) return { tipo: "incerto", pedido, mensagem };
  if (r.status === 503) return { tipo: "indisponivel", pedido, mensagem };
  const res = d.resultado;
  if (res === "referencia_criada" || res === "referencia_existente") return pedido ? { tipo: "referencia", pedido, mensagem, resultado: res } : { tipo: "incerto", pedido: null, mensagem };
  if (res === "pagamento_ja_confirmado") return { tipo: "pago", pedido, mensagem };
  if (res === "aguardar_processamento") return { tipo: "aguardar", pedido, mensagem };
  if (res === "pedido_encerrado") return { tipo: "encerrado", pedido, mensagem };
  // «Sem pedido» só vale quando o servidor o diz de forma explícita. Uma resposta sem pedido NÃO prova que não existe pagamento.
  if (r.ok && d.sucesso === true && res === "sem_pagamento_pendente" && d.modo === "actual" && d.pedido === null && Array.isArray(d.pedidos) && d.pedidos.length === 0 && d.quantidade === 0) return { tipo: "sem_pedido", pedido: null, mensagem };
  if (res === "sem_pedido" || res === "sem_pedido_activo") return { tipo: "sem_pedido", pedido: null, mensagem };
  // Consulta que devolve um pedido: só com estado conhecido; um estado desconhecido é inconclusivo.
  if (r.ok && d.sucesso !== false && pedido) return ESTADO_PAGAMENTO[pedido.estado] ? { tipo: "referencia", pedido, mensagem, resultado: res || null } : { tipo: "incerto", pedido: null, mensagem };
  if (r.ok && d.sucesso !== false) return { tipo: "incerto", pedido: null, mensagem };    // resposta sem pedido nem resultado explícito: inconclusiva
  return { tipo: "erro", pedido, mensagem };
}

// Condição de acesso (fonte oficial). Falha de rede NUNCA é «expirado».
const CONDICOES_ACESSO = ["administrador", "trial_activo", "trial_terminado", "subscricao_activa", "acesso_recompensa", "acesso_expirado", "requer_verificacao"];
const acessoConsultar = async () => {
  const r = await chamarRpc("klaco_consultar_meu_acesso");
  const d = r.ok ? objetoOuNulo(r.dados) : null;
  if (d && CONDICOES_ACESSO.includes(d.condicao)) return { estado: "ok", dados: d, uid: r.uid };
  return { estado: "erro", dados: null, uid: r.uid };
};
// ── Segurança do PIN e da conta (RPCs klaco_pin_* e Edge Function klaco-seguranca, versão delete-09.0) ──────────────
// O PIN novo nunca é guardado em perfis.dados, localStorage, cache nem registos: só vive no estado do ecrã que o recolhe
// e vai directo para o servidor. Um estado desconhecido NUNCA volta ao PIN antigo.
const SEG_FUNCAO = "klaco-seguranca";
const msgSegura = (m) => (typeof m === "string" && m.length > 0 && m.length <= 200 && !/sql|postgres|pgrst|exception|stack|trace|supabase|\brpc\b|undefined|\bnull\b|\bat \S+\.(js|ts)|https?:|token|secret|jwt|[0-9a-f]{8}-[0-9a-f]{4}-/i.test(m)) ? m : null;
const numOuNulo = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);
const pinEstadoLer = async () => {
  const r = await chamarRpc("klaco_pin_estado");
  const d = r.ok ? objetoOuNulo(r.dados) : null;
  // Resposta incompleta (sem os dois campos principais) não é «sem PIN»: é estado desconhecido.
  if (d && typeof d.pin_migrado === "boolean" && typeof d.pin_configurado === "boolean") {
    return { estado: "ok", uid: r.uid, dados: { pin_migrado: d.pin_migrado, pin_configurado: d.pin_configurado, pin_seguro_disponivel: d.pin_seguro_disponivel === true,
      bloqueado: d.bloqueado === true, bloqueado_ate: typeof d.bloqueado_ate === "string" ? d.bloqueado_ate : null, tentativas_restantes: numOuNulo(d.tentativas_restantes) } };
  }
  return { estado: "erro", uid: r.uid, dados: null, rede: !!r.rede };
};
// Validação no servidor (contrato de klaco_pin_validar: ok, codigo, tentativas_restantes, bloqueado_ate).
// Só desbloqueia com ok === true E codigo === "pin_validado". Qualquer outra coisa (erro, resposta incompleta, código desconhecido) mantém bloqueado.
function pinInterpretar(r) {
  if (r.semSessao) return { tipo: "sessao", uid: r.uid };
  if (!r.ok) return { tipo: r.rede ? "rede" : "erro", uid: r.uid };
  const d = objetoOuNulo(r.dados);
  if (!d) return { tipo: "erro", uid: r.uid };
  const info = { bloqueadoAte: typeof d.bloqueado_ate === "string" ? d.bloqueado_ate : null, restantes: numOuNulo(d.tentativas_restantes) };
  if (d.ok === true && d.codigo === "pin_validado") return { tipo: "ok", uid: r.uid };
  if (d.codigo === "pin_incorrecto") return { tipo: "errado", ...info, uid: r.uid };
  if (d.codigo === "pin_bloqueado") return { tipo: "bloqueado", ...info, uid: r.uid };
  if (d.codigo === "pin_nao_configurado") return { tipo: "nao_configurado", uid: r.uid };
  if (d.codigo === "pin_seguro_desactivado") return { tipo: "desactivado", uid: r.uid };
  return { tipo: "erro", uid: r.uid };
}
const pinValidarSrv = async (pin) => {
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) return { tipo: "erro" };
  return pinInterpretar(await chamarRpc("klaco_pin_validar", { p_pin: pin }));
};
// Edge Function de segurança: o nome da operação vai em «operacao». tipo: ok | recusa | rede | sessao.
async function segChamar(operacao, extra) {
  const r = await chamarEdge(SEG_FUNCAO, { operacao, ...(extra || {}) });
  if (r.semSessao) return { tipo: "sessao", uid: r.uid, dados: {} };
  if (r.rede) return { tipo: "rede", uid: r.uid, dados: {} };
  const d = r.dados || {};
  const falhou = !r.ok || d.sucesso === false || d.ok === false;
  return { tipo: falhou ? "recusa" : "ok", dados: d, status: r.status, uid: r.uid, msg: msgSegura(d.mensagem) };
}
const idAutorizacao = (d) => (d && (typeof d.autorizacao_id === "string" || typeof d.autorizacao_id === "number") && String(d.autorizacao_id) !== "") ? d.autorizacao_id : null;
// Disponibilidade das operações de PIN: exige, explicitamente, pin_seguro_disponivel na RPC e, na Edge Function (operação «estado»),
// ok, edge_activa, pin_seguro_disponivel, recuperacao_activa, recuperacao_email_disponivel e email_verificado, todos a true.
const segPinDisponivel = (pinEstado, segEstado) => {
  const d = segEstado && segEstado.tipo === "ok" ? segEstado.dados : null;
  return !!(pinEstado && pinEstado.pin_seguro_disponivel === true && d && d.ok === true && d.edge_activa === true && d.pin_seguro_disponivel === true
    && d.recuperacao_activa === true && d.recuperacao_email_disponivel === true && d.email_verificado === true);
};
const PEDIDO_ELIMINACAO_LIVRE = [null, undefined, "", "nenhum", "sem_pedido", "cancelado", "expirado"];
async function autenticacaoRecente(minutos = 10) {
  const s = await sessaoAtual();
  const u = s && s.user;
  const t = u ? Date.parse(u.last_sign_in_at || "") : NaN;
  return { uid: u ? u.id : null, email: u ? (u.email || null) : null, phone: u ? (u.phone || null) : null, recente: Number.isFinite(t) && (Date.now() - t) < minutos * 60000 };
}
const mascarar = (s) => { if (!s) return ""; const [a, b] = String(s).split("@"); return b ? `${a.slice(0, 2)}***@${b}` : `***${String(s).slice(-3)}`; };

// Convites (programa novo, gerado e controlado pelo servidor)
const mensagemConvite = (link) => `Descobri a KLACO: diz-me todos os dias quanto posso gastar, sem culpa. Cria a tua conta pelo meu link: ${link}`;
const REGEX_CODIGO_CONVITE = /^[A-Z0-9]{12}$/;
const conviteObterCodigo = async () => {
  const r = await chamarRpc("convite_obter_codigo");
  if (!r.ok) return { ok: false, uid: r.uid };
  const bruto = typeof r.dados === "string" ? r.dados : (objetoOuNulo(r.dados) || {}).codigo_convite || (objetoOuNulo(r.dados) || {}).codigo;
  const c = typeof bruto === "string" ? bruto.trim().toUpperCase() : "";
  return REGEX_CODIGO_CONVITE.test(c) ? { ok: true, codigo: c, uid: r.uid } : { ok: false, uid: r.uid };
};
const conviteSaldo = async () => {
  const r = await chamarRpc("convite_consultar_saldo");
  const d = r.ok ? objetoOuNulo(r.dados) : null;
  if (!d || d.sucesso === false || d.ok === false) return { ok: false, rede: r.rede, uid: r.uid };
  // O servidor pode responder sucesso técnico com o programa ainda fechado.
  if (d.resultado === "programa_indisponivel") return { ok: false, indisponivel: true, saldo: d, uid: r.uid };
  return { ok: true, saldo: d, uid: r.uid };
};
const conviteRegistar = (codigo) => chamarRpc("convite_registar", { p_codigo: codigo });
// Classifica a resposta de convite_registar. Só o servidor decide; aqui apenas se distingue o que fazer com o código pendente:
//  confirmada | anterior (já estava associada)  → terminou, limpa o código;
//  recusada (decisão definitiva do servidor)    → terminou, limpa o código;
//  indisponivel (programa/serviço temporariamente fora) | comunicacao (sem resposta) | interno (erro do servidor)
//                                               → recuperável: o código fica guardado e tenta-se de novo (com limite).
// Os códigos de resposta do servidor não estão documentados: reconhece-se «anterior» e «indisponível» por palavras no código/mensagem;
// qualquer resposta não reconhecida fica recuperável; não se apaga o código pendente sem uma recusa explícita e conhecida.
const RE_ANTERIOR = /ja_(regist|associ|exist)|j[aá] (regist|associ|exist)|anterior|already/i;
const RE_RECUSA_DEFINITIVA = /codigo_invalido|conta_nao_elegivel|prazo_convite_terminado|conta_com_pagamentos|auto_convite_nao_permitido/i;
const RE_TEMPORARIO = /indispon|temporari|temporár|desactiv|desativ|inactiv|inativ|manuten|mais tarde|tenta de novo|not_enabled|unavailable/i;
function classificarConviteRegisto(r) {
  if (!r || r.semSessao) return "comunicacao";
  if (!r.ok) {
    if (r.rede) return "comunicacao";
    const cod = String(r.codigo || ""); const msg = String(r.erro || "");
    if (/^(XX|53|57|58)/.test(cod) || /^PGRST(0|5)/.test(cod) || /internal|interno|timeout|statement/i.test(msg)) return "interno";
    if (/^(42883|42P01|PGRST20[0-9])$/.test(cod) || /does not exist|n[aã]o existe|could not find/i.test(msg)) return "indisponivel"; // RPC/tabela ainda não instalada
    if (RE_TEMPORARIO.test(msg)) return "indisponivel";
    return "interno";
  }
  const d = objetoOuNulo(r.dados);
  if (!d) return "interno";
  const texto = [d.codigo, d.resultado, d.estado, d.motivo, d.mensagem, d.erro].filter(x => typeof x === "string").join(" ");
  if (d.ok === true || d.sucesso === true) return (d.ja_registado === true || d.ja_associado === true || RE_ANTERIOR.test(texto)) ? "anterior" : "confirmada";
  if (d.ok === false || d.sucesso === false) {
    if (RE_ANTERIOR.test(texto)) return "anterior";
    if (RE_RECUSA_DEFINITIVA.test(texto)) return "recusada";
    if (RE_TEMPORARIO.test(texto)) return "indisponivel";
    if (/^(XX|53|57|58)/.test(String(d.codigo || "")) || /interno|internal/i.test(texto)) return "interno";
    return "interno";
  }
  return "interno"; // forma inesperada: não se assume nem sucesso nem recusa
}
// Código recebido pelo URL (?ref=): fica só nesta sessão do separador, durante o OTP. NÃO é uma associação
// (essa só existe depois de convite_registar) e nunca vai para localStorage nem para perfis.dados.
const CHAVE_REF_TEMP = "klaco_ref_pendente";
function guardarRefDoUrl() {
  try {
    const bruto = (new URLSearchParams(window.location.search).get("ref") || "").trim().toUpperCase();
    if (REGEX_CODIGO_CONVITE.test(bruto)) window.sessionStorage.setItem(CHAVE_REF_TEMP, bruto);
  } catch (e) {}
}
const lerRefPendente = () => { try { const c = window.sessionStorage.getItem(CHAVE_REF_TEMP) || ""; return REGEX_CODIGO_CONVITE.test(c) ? c : null; } catch (e) { return null; } };
const limparRefPendente = () => { try { window.sessionStorage.removeItem(CHAVE_REF_TEMP); } catch (e) {} };
guardarRefDoUrl();

// Administração (todas pelas RPC oficiais; a autorização é do servidor)
const adminListarUtilizadores = (a) => chamarRpc("admin_listar_utilizadores_v2", { p_pesquisa: a.pesquisa || null, p_condicao: a.condicao || "todos", p_limite: a.limite, p_offset: a.offset });
const adminCondicaoUtilizador = (id) => chamarRpc("admin_consultar_condicao_utilizador", { p_utilizador_id: id });
const adminClassificarAcesso = (id) => chamarRpc("admin_classificar_acesso", { p_utilizador_id: id });
const adminListarPagamentos = (a) => chamarRpc("admin_listar_pagamentos_v2", { p_utilizador_id: a.utilizadorId || null, p_estado: a.estado || "todos", p_origem: a.origem || "todos", p_limite: a.limite, p_offset: a.offset });
const adminMonitorizarConvites = (a) => chamarRpc("admin_monitorizar_convites", { p_estado: a.estado || null, p_limite: a.limite, p_offset: a.offset });
const adminMonitorizarNotificacoes = () => chamarRpc("admin_monitorizar_notificacoes");
const adminListarFalhasNotificacoes = (a) => chamarRpc("admin_listar_falhas_notificacoes", { p_estado: a.estado || null, p_limite: a.limite, p_offset: a.offset });
const adminListarAuditoriaNotificacoes = (a) => chamarRpc("admin_listar_auditoria_notificacoes", { p_utilizador_id: a.utilizadorId || null, p_limite: a.limite, p_offset: a.offset });
const adminReactivarNotificacao = (utilizadorId) => chamarRpc("admin_reactivar_notificacao_utilizador", { p_utilizador_id: utilizadorId });
const adminResolverOcorrencia = (id, motivo) => chamarRpc("admin_resolver_ocorrencia_convite", { p_ocorrencia_id: id, p_motivo: motivo });

// Apresentação
const fmtValorKz = (v, moeda) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  const un = !moeda || moeda === "AOA" ? "Kz" : moeda;
  return (Number.isInteger(n) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " " + un : fmtKz(n).replace("Kz", un));
};
const fmtDataHoraLuanda = (iso) => {
  try { const d = new Date(iso); if (isNaN(d.getTime())) return "—";
    return d.toLocaleString("pt-PT", { timeZone: "Africa/Luanda", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "—"; }
};
const fmtDataLuandaCurta = (iso) => {
  try { const d = new Date(iso); if (isNaN(d.getTime())) return String(iso || "—");
    return d.toLocaleDateString("pt-PT", { timeZone: "Africa/Luanda", day: "2-digit", month: "2-digit", year: "numeric" }); } catch (e) { return "—"; }
};
const ROTULO_CONDICAO = {
  administrador: "Administrador", trial_activo: "Teste em curso", trial_terminado: "Teste terminado", subscricao_activa: "Subscrição activa",
  acesso_recompensa: "Acesso por recompensa", acesso_expirado: "Acesso expirado", requer_verificacao: "Requer verificação", pagamento_pendente: "Pagamento pendente", todos: "Todos",
};
const COR_CONDICAO = { administrador: "#F59E0B", trial_activo: "#F59E0B", trial_terminado: "#EF4444", subscricao_activa: "#22C55E", acesso_recompensa: "#22C55E", acesso_expirado: "#EF4444", requer_verificacao: "#3B82F6", pagamento_pendente: "#F59E0B" };
// Preço de um plano a partir de appypay-config-pagamentos (array de planos ou objecto indexado por plano).

function precoDoPlano(planos, plano) {
  let item = null;

  if (Array.isArray(planos)) {
    item = planos.find(x => x && x.plano === plano) || null;
  } else if (planos && typeof planos === "object") {
    item = (planos[plano] && typeof planos[plano] === "object")
      ? { plano, ...planos[plano] }
      : (planos.plano === plano ? planos : null);
  }

  if (!item) return null;

  const aplicavel = Number(item.valor_aplicavel);
  if (!Number.isFinite(aplicavel)) return null;

  const normal = Number(item.preco_normal);
  const referencia = Number(item.preco_referencia);

  return {
    valor: aplicavel,
    normal: Number.isFinite(normal) ? normal : null,
    precoReferencia: Number.isFinite(referencia) && referencia > 0
      ? referencia
      : null,
    moeda: item.moeda || "AOA"
  };
}


// Camada fina sobre o Supabase. A lógica da app não muda; estas funções só ligam
// o estado existente à base de dados. RLS garante que cada utilizador só toca no
// que é seu. NUNCA usar service_role aqui (só a chave anon, via cliente importado).

// Cria/atualiza o perfil após signup (id = auth.users.id). Não apaga dados existentes.
async function upsertPerfil(user, extra = {}) {
  if (!user?.id) return;
  const payload = {
    id: user.id,
    email: user.email || extra.email || null,
    telefone: extra.telefone || user.phone || null,
    ...(extra.nome ? { nome: extra.nome } : {}),
  };
  // onConflict id: se já existe, atualiza só o que passamos (não sobrescreve o resto)
  const { error } = await supabase.from("perfis").upsert(payload, { onConflict: "id" });
  if (error) console.error("upsertPerfil:", error.message);
}

// Persiste o NOME em perfis.nome no Supabase (fonte oficial do nome).
// Usado no fim do setup e ao editar dados. O estado local é atualizado só depois.
async function guardarNome(userId, nome) {
  if (!userId || !nome) return { ok: false };
  // Só muda a coluna «nome»: NÃO toca em atualizado_em, que é a referência da gravação condicional de perfis.dados.
  // Assim a referência (refServidor) continua a corresponder ao estado financeiro lido e nunca avança isoladamente.
  const { error } = await supabase
    .from("perfis")
    .update({ nome })
    .eq("id", userId);
  if (error) { console.error("guardarNome:", error.message); return { ok: false, erro: error.message }; }
  return { ok: true };
}

// Último perfis.atualizado_em lido (ou confirmado numa gravação) desta conta. A gravação de perfis.dados só se aplica se a
// linha ainda tiver este valor: se outro aparelho ou o servidor a alterou entretanto, não se grava nada (ver guardarDados).
let refServidor = { uid: null, valor: undefined };

// Carrega o perfil do utilizador autenticado
async function carregarPerfil(userId) {
  const { data, error } = await supabase.from("perfis").select("*").eq("id", userId).single();
  if (error) { console.error("carregarPerfil:", error.message); return null; }
  refServidor = { uid: userId, valor: data && data.atualizado_em !== undefined ? data.atualizado_em : null }; // base da gravação condicional
  return data;
}
// Compara dois objectos de dados independentemente da ordem das chaves.
const dadosIguais = (a, b) => {
  const norm = (v) => Array.isArray(v) ? v.map(norm) : (v && typeof v === "object")
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])])) : v;
  try { return JSON.stringify(norm(a)) === JSON.stringify(norm(b)); } catch (e) { return false; }
};
// Depois de um reinício confirmado: lê o perfil e só avança a referência (atualizado_em) se os dados lidos forem
// exactamente os que a app vai passar a usar (os do reinício). Devolve false se não coincidirem ou não for possível
// ler: a referência fica como estava e quem chama recupera os dados do servidor.
async function actualizarReferenciaServidor(userId, dadosEsperados) {
  try {
    const { data, error } = await supabase.from("perfis").select("dados, atualizado_em").eq("id", userId).single();
    if (error || !data || !dadosIguais(data.dados || {}, dadosEsperados || {})) return false;
    refServidor = { uid: userId, valor: data.atualizado_em !== undefined ? data.atualizado_em : null };
    return true;
  } catch (e) { return false; }
}

// Persiste o estado da app em perfis.dados (chamado com debounce).
// Devolve true (aceite), false (falhou) ou "conflito": o servidor recusou a gravação porque os dados que
// a app tinha já não são os actuais (reinício financeiro feito entretanto, p. ex. noutro aparelho).
// Em caso de conflito NÃO se reenvia nada: a app recarrega os dados do servidor.
async function guardarDados(userId, dados) {
  // Gravação condicional: só se aplica se perfis.atualizado_em ainda for o que a app leu (ou confirmou na gravação anterior).
  if (refServidor.uid !== userId || refServidor.valor === undefined) { console.error("guardarDados: sem referência do servidor"); return false; }
  const antes = refServidor.valor;
  const novo = new Date().toISOString();
  let resp;
  try {
    let q = supabase.from("perfis").update({ dados, atualizado_em: novo }).eq("id", userId);
    q = antes === null ? q.is("atualizado_em", null) : q.eq("atualizado_em", antes);
    resp = await q.select("id, atualizado_em"); // devolve a linha realmente actualizada
  } catch (e) {
    console.error("guardarDados:", e);
    return false; // falha de rede: nada foi confirmado
  }
  const { data, error } = resp || {};
  if (error) {
    if (error.code === "KL001" || error.code === "KL002" || /revisao_financeira_desactualizada/.test(error.message || "")) {
      console.error("guardarDados: dados desactualizados (revisão financeira)");
      return "conflito";
    }
    console.error("guardarDados:", error.message);
    return false;
  }
  // O Supabase não devolve erro quando nenhuma linha é actualizada: aqui é conflito (a linha mudou desde a última leitura).
  if (!Array.isArray(data) || data.length !== 1 || data[0]?.id !== userId) {
    console.error("guardarDados: nenhuma linha foi actualizada (dados alterados entretanto)");
    return "conflito";
  }
  if (refServidor.uid === userId && refServidor.valor === antes) refServidor = { uid: userId, valor: data[0].atualizado_em || novo };
  return true; // o servidor confirmou que o perfil foi actualizado
}

// ── Cache local por utilizador ────────────────────────────────────────────────────────────────────
// Chave klaco_state:<userId> (userId = perfis.id da conta autenticada). Um único objecto guarda o proprietário, os
// dados, a revisão financeira e o estado de sincronização. Só se escreve depois de o perfil ter sido lido do
// servidor. Um cache sem proprietário identificável (a chave antiga «klaco_state») NUNCA é recuperado nem associado a
// uma conta: é guardado à parte (klaco_cache_legado). Dados locais ainda não sincronizados são preservados à parte
// (klaco_nao_sincronizado:<userId>), sem sobrescrever nem associar a outra conta, e nunca são enviados sozinhos.
const CACHE_LEGADO = "klaco_state";
const chaveCache = (uid) => `klaco_state:${uid}`;
const chaveNaoSincronizado = (uid) => `klaco_nao_sincronizado:${uid}`;
function lerCache(uid) {
  try {
    const c = JSON.parse(window.localStorage.getItem(chaveCache(uid)) || "null");
    if (c && c.dono === uid && c.dados && typeof c.dados === "object") return c;
  } catch (e) {}
  return null;
}
function escreverCache(uid, estado, sincronizado) {
  if (cacheProtegido.has(uid)) return false; // a cópia não sincronizada não ficou preservada: o cache original mantém-se
  try {
    window.localStorage.setItem(chaveCache(uid), JSON.stringify({
      v: 1, dono: uid, revisao: Math.max(0, Math.floor(Number(estado && estado.revisaoFinanceira) || 0)),
      sincronizado: !!sincronizado, atualizadoEm: new Date().toISOString(), dados: estado,
    }));
    return true;
  } catch (e) { return false; }
}
// Preserva à parte o cache desta conta se tiver alterações por sincronizar. Cada versão diferente é acrescentada
// (nunca se elimina nem se substitui uma anterior; versões idênticas não se duplicam). Formato: { dono, versoes:[{ preservadoEm,
// revisao, dados }] }; o formato antigo (um só objecto { dono, preservadoEm, revisao, dados }) continua a ser lido.
// Devolve true se não havia nada a preservar ou se a cópia ficou guardada; false se o armazenamento falhou ou a cópia
// existente não é desta conta. Nesse caso o cache original NÃO pode ser substituído nem eliminado (cacheProtegido).
const cacheProtegido = new Set();
function preservarNaoSincronizado(uid) {
  if (!uid) return true;
  try {
    const c = lerCache(uid);
    if (!c || c.sincronizado || !c.dados.setup) { cacheProtegido.delete(uid); return true; }
    const k = chaveNaoSincronizado(uid);
    const bruto = window.localStorage.getItem(k);
    let versoes = [];
    if (bruto) {
      const ant = JSON.parse(bruto);
      if (!ant || ant.dono !== uid) throw new Error("dono"); // nunca misturar nem substituir cópias de outro proprietário
      versoes = Array.isArray(ant.versoes) ? ant.versoes : (ant.dados ? [{ preservadoEm: ant.preservadoEm, revisao: ant.revisao, dados: ant.dados }] : []);
    }
    const dadosJson = JSON.stringify(c.dados);
    if (!versoes.some(v => v && JSON.stringify(v.dados) === dadosJson)) {
      versoes = [...versoes, { preservadoEm: new Date().toISOString(), revisao: c.revisao, dados: c.dados }];
      window.localStorage.setItem(k, JSON.stringify({ dono: uid, versoes }));
      if (!window.localStorage.getItem(k)) throw new Error("nao_guardou");
    }
    cacheProtegido.delete(uid);
    return true;
  } catch (e) { cacheProtegido.add(uid); return false; }
}
// Cache da versão anterior (sem proprietário): fica à parte, nunca usado; a chave antiga deixa de existir.
function preservarCacheLegado() {
  try {
    const b = window.localStorage.getItem(CACHE_LEGADO);
    if (!b) return;
    if (!window.localStorage.getItem("klaco_cache_legado")) window.localStorage.setItem("klaco_cache_legado", b);
    if (window.localStorage.getItem("klaco_cache_legado")) window.localStorage.removeItem(CACHE_LEGADO);
    window.localStorage.removeItem("klaco_state_dono");
  } catch (e) {}
}

// ── Reinício financeiro por confirmar ─────────────────────────────────────────────────────────────
// Chave klaco_reinicio_pendente:<userId>. Registado e CONFIRMADO (lido de volta) ANTES de chamar a RPC; se o
// armazenamento falhar, o reinício não é executado. Sobrevive a refresh, logout, troca de conta e falhas de
// comunicação. Só se apaga quando o proprietário e o UUID da operação correspondem e o resultado é definitivo.
const chaveReinicio = (uid) => `klaco_reinicio_pendente:${uid}`;
function lerReinicioPendente(userId) {
  try {
    const r = JSON.parse(window.localStorage.getItem(chaveReinicio(userId)) || "null");
    if (r && r.userId === userId && typeof r.operacaoId === "string" && Number.isFinite(Number(r.revisaoEsperada))
        && typeof r.apagarObjectivos === "boolean" && r.config && typeof r.config === "object") return r;
  } catch (e) {}
  return null;
}
// operacao: { operacaoId, revisaoEsperada, apagarObjectivos, config }. Devolve o registo confirmado ou null.
function guardarReinicioPendente(userId, operacao) {
  try {
    if (!userId || !operacao || !operacao.operacaoId) return null;
    const reg = {
      userId, operacaoId: operacao.operacaoId, revisaoEsperada: Number(operacao.revisaoEsperada) || 0,
      apagarObjectivos: !!operacao.apagarObjectivos, config: operacao.config, criadoEm: new Date().toISOString(),
    };
    window.localStorage.setItem(chaveReinicio(userId), JSON.stringify(reg));
    const lido = lerReinicioPendente(userId);
    return lido && lido.operacaoId === reg.operacaoId ? lido : null;
  } catch (e) { return null; }
}
function limparReinicioPendente(userId, operacaoId) {
  try {
    const r = lerReinicioPendente(userId);
    if (!r || r.userId !== userId || r.operacaoId !== operacaoId) return false;
    window.localStorage.removeItem(chaveReinicio(userId));
    return true;
  } catch (e) { return false; }
}

// Revisão financeira vinda do servidor (perfis.revisao_financeira; 0 se a coluna ainda não existe).
const revisaoDoPerfil = (perfil) => ({ revisaoFinanceira: Math.max(0, Math.floor(Number(perfil && perfil.revisao_financeira) || 0)) });

// Estado da app a partir do perfil lido do servidor. O SERVIDOR é a fonte oficial: o estado é construído só com
// os valores por omissão + o que o servidor devolveu, por isso uma propriedade ausente no servidor não recupera
// um valor antigo do cache local (localStorage) e o cache nunca é associado à revisão financeira do servidor.
// Do estado local só se mantém o que não vive em perfis.dados (conta, email se o perfil não o trouxer).
function estadoDoServidor(prev, perfil, dados, contaInfo, extra) {
  const d = dados && typeof dados === "object" ? dados : {};
  return {
    ...INIT, ...d, ...contaInfo, ...revisaoDoPerfil(perfil),
    ...(perfil && perfil.nome ? { nome: perfil.nome } : {}),
    ...(d.conta === undefined && prev && prev.conta !== undefined ? { conta: prev.conta } : {}),
    email: (perfil && perfil.email) || (prev && prev.email) || INIT.email,
    ...(extra || {}),
  };
}

// ── Recomeçar vida financeira (RPC reiniciar_vida_financeira) ──────────────────────────────────
// A opção só existe se o servidor disser que está disponível (protecções instaladas e interruptor ligado).
async function reinicioDisponivelNoServidor() {
  try {
    const { data, error } = await supabase.rpc("reinicio_financeiro_disponivel");
    if (error) return false;
    return data?.ok === true && data?.disponivel === true;
  } catch (e) { return false; }
}
// Resultado: { estado: "ok" | "conflito" | "recusado" | "incerto", dados?, revisao?, codigo? }
//  - "ok": o servidor gravou (ou já tinha gravado esta mesma operação) e devolveu os dados actualizados;
//  - "conflito": os dados da app estavam desactualizados; nada foi apagado;
//  - "recusado": o servidor validou e recusou (nada foi apagado);
//  - "incerto": sem resposta fiável (rede, tempo esgotado, erro do servidor). O resultado tem de ser
//    consultado no servidor antes de permitir nova tentativa.
async function executarReinicioFinanceiro({ operacao, revisao, apagarObjectivos, config }) {
  try {
    const { data, error } = await supabase.rpc("reiniciar_vida_financeira", {
      p_operacao: operacao, p_revisao_esperada: revisao, p_apagar_objectivos: !!apagarObjectivos, p_config: config,
    });
    if (error || !data || typeof data !== "object" || typeof data.ok !== "boolean") return { estado: "incerto" };
    if (data.ok === true) {
      if (!data.dados || typeof data.dados !== "object" || !Number.isFinite(Number(data.revisao))) return { estado: "incerto" };
      return { estado: "ok", dados: data.dados, revisao: Number(data.revisao) };
    }
    if (data.codigo === "revisao_desactualizada") return { estado: "conflito", dados: data.dados || null, revisao: Number(data.revisao) || 0 };
    return { estado: "recusado", codigo: data.codigo || "erro" };
  } catch (e) { return { estado: "incerto" }; }
}
// Reforço manual de um objectivo (RPC klaco_registar_reforco_objectivo). Só o servidor regista e confirma.
// Resultado: { estado: "ok", jaAplicado } | "conflito" (KL001/KL002/revisão desactualizada) | "recusado" | "incerto" (sem resposta fiável).
const eConflitoReforco = (txt) => /KL00[12]|desactualizad|revisao_/i.test(String(txt || ""));
// categoriaOrigem: "necessidades" | "qualidade" | "investimento" (assinatura nova, 6 parâmetros). Sem categoria
// (undefined) usa-se a assinatura antiga de 5 parâmetros, só para retomar operações pendentes da versão anterior.
async function registarReforcoObjectivo({ operacao, objectivoId, valor, revisao, periodo, categoriaOrigem }) {
  try {
    const args = { p_operacao: operacao, p_objectivo_id: objectivoId, p_valor: valor, p_revisao_esperada: revisao, p_periodo: periodo };
    if (categoriaOrigem !== undefined) args.p_categoria_origem = categoriaOrigem;
    const { data, error } = await supabase.rpc("klaco_registar_reforco_objectivo", args);
    if (error) {
      if (eConflitoReforco(error.code) || eConflitoReforco(error.message)) return { estado: "conflito" };
      return error.code ? { estado: "recusado", codigo: error.code } : { estado: "incerto" };
    }
    if (!data || typeof data !== "object" || typeof data.ok !== "boolean") return { estado: "incerto" };
    if (data.ok === true) return { estado: "ok", jaAplicado: data.ja_aplicado === true };
    if (eConflitoReforco(data.codigo) || eConflitoReforco(data.erro)) return { estado: "conflito" };
    return { estado: "recusado", codigo: data.codigo || "erro" };
  } catch (e) { return { estado: "incerto" }; }
}
// Consulta o servidor depois de um resultado incerto. Devolve null se não conseguiu consultar (a app
// continua a bloquear nova tentativa) ou { aplicado, revisao, dados }.
async function consultarResultadoReinicio(userId, operacao, revisaoAntes) {
  try {
    const { data, error } = await supabase.from("perfis").select("dados, revisao_financeira").eq("id", userId).single();
    if (error || !data) return null;
    const revisao = Math.max(0, Math.floor(Number(data.revisao_financeira) || 0));
    const aplicado = !!(data.dados && data.dados.ultimoReinicio && data.dados.ultimoReinicio.id === operacao);
    return { aplicado, revisao, mudou: revisao !== revisaoAntes, dados: data.dados || {} };
  } catch (e) { return null; }
}

// Guarda no servidor UM guia como visualizado (perfis.dados.guiasVisualizados[<guia>] = versão), sem gravar o estado
// financeiro nem outras preferências. Devolve true só se o servidor confirmou. Se falhar, a app não volta a mostrar
// o guia nesta sessão e o estado local (que também se grava com a gravação normal) acaba por o persistir.
async function marcarGuiaVisualizado(guia, versao) {
  try {
    const { data, error } = await supabase.rpc("marcar_guia_visualizado", { p_guia: guia, p_versao: versao });
    if (error) { console.error("marcarGuiaVisualizado:", error.message); return false; }
    if (data?.ok === true) return true;
    console.error("marcarGuiaVisualizado:", data?.codigo || data);
    return false;
  } catch (e) { console.error("marcarGuiaVisualizado:", e); return false; }
}

// ── Métricas: origem do registo e primeira atividade financeira ────────────────
// Todos os UPDATE abaixo são condicionais (WHERE coluna IS NULL): nunca substituem um valor
// já preenchido, mesmo com operações simultâneas, vários separadores ou estado desatualizado.
const ORIGEM_VALIDA = /^[a-z0-9_-]{1,40}$/;

// Origem do registo: usa a origem gravada nos metadados do Auth no momento em que a conta foi
// criada (signInWithOtp options.data). Contas antigas não têm origem e ficam como estão.
async function guardarOrigemRegisto(user) {
  try {
    const origem = user?.user_metadata?.origem;
    if (!user?.id || typeof origem !== "string" || !ORIGEM_VALIDA.test(origem)) return;
    // A coluna só se escreve pela RPC (valida o valor e só preenche se estiver vazia).
    const { data, error } = await supabase.rpc("guardar_origem_registo", { p_origem: origem });
    if (error) { console.error("guardarOrigemRegisto:", error.message); return; }
    if (data?.ok !== true) console.error("guardarOrigemRegisto:", data?.codigo);
  } catch (e) { console.error("guardarOrigemRegisto:", e); }
}

// Marca a 1.ª atividade ("gasto" | "rendimento") através da RPC marcar_primeira_atividade.
// Devolve true só se o servidor confirmou; qualquer erro devolve false (a pendência mantém-se).
async function marcarPrimeiraAtividade(userId, tipo) {
  try {
    // RPC: o servidor trata da data e só preenche colunas vazias. Sucesso = "marcado" ou "ja_registado".
    const { data, error } = await supabase.rpc("marcar_primeira_atividade", { p_tipo: tipo });
    if (error) { console.error("marcarPrimeiraAtividade:", error.message); return false; }
    if (data?.ok === true && (data.resultado === "marcado" || data.resultado === "ja_registado")) return true;
    console.error("marcarPrimeiraAtividade:", data?.codigo || data);
    return false;
  } catch (e) { console.error("marcarPrimeiraAtividade:", e); return false; }
}

// Chamada só depois de guardarDados ter sido aceite. Só marca se a operação foi a 1.ª da conta
// (pendente) E o snapshot realmente gravado já a contém (evita gravações antigas ainda em curso).
// Repetição segura: depois de uma falha só volta a tentar passados COOLDOWN_METRICAS_MS (não há limite de
// tentativas, por isso nunca desiste) e nunca há duas chamadas em simultâneo. Não bloqueia gravações.
const COOLDOWN_METRICAS_MS = 30000;
let metricasEmCurso = false;
async function confirmarMetricas(pendentes, userId, snapshot) {
  if (!pendentes || pendentes.uid !== userId) return;
  const querGasto = pendentes.gasto && (snapshot?.despesas || []).length > 0;
  const querRendimento = pendentes.rendimento && (snapshot?.entradasExtra || []).length > 0;
  if (!querGasto && !querRendimento) return;
  if (metricasEmCurso) return;
  if (pendentes.aguardaAte && Date.now() < pendentes.aguardaAte) return;
  metricasEmCurso = true;
  try {
    let falhou = false;
    if (querGasto) { if (await marcarPrimeiraAtividade(userId, "gasto")) pendentes.gasto = false; else falhou = true; }
    if (querRendimento) { if (await marcarPrimeiraAtividade(userId, "rendimento")) pendentes.rendimento = false; else falhou = true; }
    pendentes.aguardaAte = falhou ? Date.now() + COOLDOWN_METRICAS_MS : 0;
  } finally { metricasEmCurso = false; }
}

// Regista uma avaliação
async function enviarAvaliacaoSupabase(userId, estrelas, texto) {
  const { error } = await supabase.from("avaliacoes").insert({ user_id: userId, estrelas, texto: texto || null });
  if (error) console.error("avaliacao:", error.message);
}

// Convites: a associação é feita só pela RPC oficial convite_registar (ver conviteRegistar); nada é gravado em perfis.dados.

// Format: 20.000,00 Kz (Angolan standard — dots for thousands, comma for decimals)
const fmtKz = (n) => {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const cents = Math.round(abs * 100);
  const intPart = Math.floor(cents / 100);
  const decPart = String(cents % 100).padStart(2, "0");
  // Add dots every 3 digits from right
  const intStr = String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return sign + intStr + "," + decPart + " Kz";
};

// ── Entrada de dinheiro com decimais (padrão angolano: . milhares, , decimais) ──
// Aceita o que a pessoa escreve (dígitos e uma vírgula), devolve:
//  - valor: número real (ex: 250567.22) para os cálculos
//  - display: texto formatado (ex: "250.567,22") para mostrar no input
const parseValorInput = (raw) => {
  // manter só dígitos e vírgulas; a primeira vírgula é o separador decimal
  let s = String(raw).replace(/[^\d,]/g, "");
  const partes = s.split(",");
  const inteira = partes[0] || "";
  const decimal = partes.length > 1 ? partes.slice(1).join("").slice(0, 2) : null; // máx 2 casas
  // valor numérico
  const numStr = decimal !== null ? `${inteira || "0"}.${decimal}` : (inteira || "");
  const valor = numStr === "" ? 0 : parseFloat(numStr);
  // display formatado
  let display = "";
  if (inteira !== "") {
    const intFmt = String(parseInt(inteira, 10)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    display = decimal !== null ? `${intFmt},${decimal}` : intFmt;
  } else if (decimal !== null) {
    display = `0,${decimal}`;
  }
  return { valor, display };
};

const todayStr = () => new Date().toISOString().split("T")[0];
const addMonths = (dateStr, n) => {
  const d = new Date(dateStr); d.setMonth(d.getMonth() + n);
  return d.toISOString().split("T")[0];
};
// Days from today TO a future date (next payment)
const daysUntil = (dateStr) => {
  if (!dateStr) return 0;
  const target = new Date(dateStr); 
  if (isNaN(target.getTime())) return 0;
  target.setHours(0,0,0,0);
  const now = new Date(); now.setHours(0,0,0,0);
  return Math.max(0, Math.round((target - now) / 86400000));
};
// Days elapsed FROM a past date (for trial tracking)
const daysSince = (dateStr) => {
  const now = new Date(); now.setHours(0,0,0,0);
  const start = new Date(dateStr); start.setHours(0,0,0,0);
  return Math.max(0, Math.round((now - start) / 86400000));
};

const CATS = [
  { id: "necessidades", label: "Necessidades",       emoji: "🏠", color: "#22C55E", desc: "Renda, água, luz, alimentação, transporte" },
  { id: "qualidade",    label: "Qualidade de Vida",  emoji: "✨", color: "#3B82F6", desc: "Lazer, saúde, roupas, restaurantes" },
  { id: "investimento", label: "Investimento",        emoji: "💎", color: "#F59E0B", desc: "Poupança, negócio, fundo de emergência" },
];

// ── COMUNIDADE & CONQUISTAS ───────────────────────────────────────────────────
// O código de convite é gerado só pelo servidor (convite_obter_codigo); o frontend nunca o inventa.

// Níveis de conquista — celebram GASTAR com intenção, não restringir
const NIVEIS = [
  { id: "iniciado",     label: "Iniciado",     emoji: "🌱", desc: "Primeiro dia a gastar com intenção",        dias: 1  },
  { id: "consciente",  label: "Consciente",   emoji: "💡", desc: "7 dias a saber o que podes gastar",          dias: 7  },
  { id: "consistente", label: "Consistente",  emoji: "🔥", desc: "14 dias sem surpresas no fim do mês",        dias: 14 },
  { id: "livre",       label: "Livre",        emoji: "🦅", desc: "30 dias a gastar no que queres, sem culpa",  dias: 30 },
  { id: "mestre",      label: "Mestre",       emoji: "💎", desc: "60 dias. O dinheiro trabalha para ti.",      dias: 60 },
];

const getNivel = (diasAtivos) => {
  let nivel = NIVEIS[0];
  for (const n of NIVEIS) { if (diasAtivos >= n.dias) nivel = n; }
  return nivel;
};

const DEFAULT_PCT = { necessidades: 60, qualidade: 30, investimento: 10 };

// Pre-defined expense suggestions per category
const SUGESTOES_ENTRADA = [
  { nome: "13º mês", emoji: "🎁" },
  { nome: "Bónus", emoji: "💰" },
  { nome: "Subsídio de férias", emoji: "🏖️" },
  { nome: "Subsídio de Natal", emoji: "🎄" },
  { nome: "Trabalho extra", emoji: "💼" },
];

const SUGESTOES = {
  necessidades: [
    { nome: "Renda / Casa",         emoji: "🏠" },
    { nome: "Mercado / Alimentação",emoji: "🛒" },
    { nome: "Água",                 emoji: "💧" },
    { nome: "Electricidade",        emoji: "💡" },
    { nome: "Combustível",          emoji: "⛽" },
    { nome: "Transporte / Táxi",    emoji: "🚕" },
    { nome: "Internet",             emoji: "📶" },
    { nome: "Telemóvel",            emoji: "📱" },
    { nome: "Medicamentos",         emoji: "💊" },
    { nome: "Escola / Propinas",    emoji: "📚" },
    { nome: "Condomínio",           emoji: "🏢" },
    { nome: "Gás",                  emoji: "🔥" },
    { nome: "Empregada doméstica",  emoji: "🧹" },
    { nome: "Motorista",            emoji: "🚗" },
    { nome: "Jardineiro",           emoji: "🌳" },
    { nome: "Segurança / Guarda",   emoji: "🛡️" },
    { nome: "Explicador / Professor", emoji: "📖" },
  ],
  qualidade: [
    { nome: "Restaurante",          emoji: "🍽️" },
    { nome: "Café",                 emoji: "☕" },
    { nome: "Roupas",               emoji: "👗" },
    { nome: "Ginásio",              emoji: "💪" },
    { nome: "Lazer / Saídas",       emoji: "🎭" },
    { nome: "Netflix / Streaming",  emoji: "🎬" },
    { nome: "Cabeleireiro / Barbearia", emoji: "✂️" },
    { nome: "Farmácia / Saúde",     emoji: "🏥" },
    { nome: "Spa / Bem-estar",      emoji: "🧘" },
    { nome: "Viagem",               emoji: "✈️" },
    { nome: "Presentes",            emoji: "🎁" },
    { nome: "Livros / Formação",    emoji: "📖" },
  ],
  investimento: [
    { nome: "Poupança bancária",    emoji: "🏦" },
    { nome: "Negócio próprio",      emoji: "💼" },
    { nome: "BODIVA / Acções",      emoji: "📈" },
    { nome: "Imobiliário",          emoji: "🏗️" },
    { nome: "Dólares / Divisas",    emoji: "💵" },
    { nome: "Fundo de emergência",  emoji: "🛡️" },
    { nome: "Formação / Cursos",    emoji: "🎓" },
    { nome: "Ouro / Metais",        emoji: "🥇" },
  ],
};

// ── SETUP (multi-step, with free back navigation + editable %) ────────────────
// ── AUTENTICAÇÃO (entrar / criar conta / recuperar) ──────────────────────────
// ── ECRÃ DE PIN ───────────────────────────────────────────────────────────────
// Serve para DEFINIR (modo "definir") e para ENTRAR (modo "entrar").
// Protege o acesso neste aparelho — como os apps de finanças (código, não password).
function PinScreen({ modo, pinCorreto, biometriaAtiva, onDefinir, onEntrar, onEsqueci, onBiometria, validar = null, info = null, esqueciRotulo = "Esqueci o meu código" }) {
  const [entrada, setEntrada] = useState("");        // o que está a ser digitado agora
  const [primeiroPin, setPrimeiroPin] = useState(""); // 1º PIN guardado (modo definir)
  const [fase, setFase] = useState("primeiro");       // primeiro | confirmar (só definir)
  const [erro, setErro] = useState("");
  const [aValidar, setAValidar] = useState(false);   // validação no servidor em curso: sem digitação nem envios duplicados
  const [, forcar] = useState(0);
  const vivoPin = useRef(true);
  useEffect(() => { vivoPin.current = true; return () => { vivoPin.current = false; }; }, []);
  // Bloqueio imposto pelo servidor (5 tentativas → 15 minutos): o teclado só se desliga enquanto o servidor diz que está bloqueado.
  const bloqueadoAteMs = info && info.bloqueadoAte ? Date.parse(info.bloqueadoAte) : NaN;
  const bloqueioActivo = !!(info && info.bloqueado && (!Number.isFinite(bloqueadoAteMs) || bloqueadoAteMs > Date.now()));
  useEffect(() => {
    if (!bloqueioActivo || !Number.isFinite(bloqueadoAteMs)) return;
    const t = setTimeout(() => forcar(n => n + 1), Math.max(500, bloqueadoAteMs - Date.now() + 500));
    return () => clearTimeout(t);
  }, [bloqueioActivo, bloqueadoAteMs]);
  // Refs espelham o estado atual — evitam closure desatualizado no setTimeout
  const faseRef = useRef(fase);
  const primeiroPinRef = useRef(primeiroPin);
  useEffect(() => { faseRef.current = fase; }, [fase]);
  useEffect(() => { primeiroPinRef.current = primeiroPin; }, [primeiroPin]);

  const premir = (d) => {
    if (entrada.length >= 4 || aValidar || bloqueioActivo) return;
    setErro("");
    const novo = entrada + d;
    setEntrada(novo);
    if (novo.length === 4) {
      // pequeno atraso só para o utilizador ver o 4º ponto preencher
      setTimeout(() => processar(novo), 120);
    }
  };
  const apagar = () => { setErro(""); setEntrada(e => e.slice(0, -1)); };

  const processar = (valor) => {
    if (modo === "definir") {
      if (faseRef.current === "primeiro") {
        // guarda o 1º PIN e passa à confirmação
        setPrimeiroPin(valor);
        setFase("confirmar");
        setEntrada("");
      } else {
        // fase confirmar: comparar com o 1º
        if (valor === primeiroPinRef.current) {
          onDefinir(valor);
        } else {
          setErro("Os códigos não coincidem. Recomeça.");
          setPrimeiroPin("");
          setFase("primeiro");
          setEntrada("");
        }
      }
    } else if (validar) {
      // modo entrar com validação no servidor (utilizadores migrados): nunca se compara com o PIN antigo
      setAValidar(true);
      validar(valor).then((r) => {
        if (!vivoPin.current) return;
        setAValidar(false); setEntrada("");
        if (r && r.tipo === "ok") { onEntrar(); return; }
        setErro(r && r.msg ? r.msg : "Código errado. Tenta de novo.");
      }).catch(() => { if (vivoPin.current) { setAValidar(false); setEntrada(""); setErro("Não foi possível validar o código. Tenta de novo."); } });
    } else {
      // modo entrar
      if (valor === pinCorreto) {
        onEntrar();
      } else {
        setErro("Código errado. Tenta de novo.");
        setEntrada("");
      }
    }
  };

  const preenchidos = entrada.length;

  const titulo = modo === "definir"
    ? (fase === "primeiro" ? "Cria o teu código" : "Confirma o código")
    : "Introduz o teu código";
  const sub = modo === "definir"
    ? "4 dígitos para proteger o teu acesso. Vais usá-lo para entrar."
    : "Bem-vindo de volta";

  return (
    <div style={S.setup}>
      <div style={{ ...S.setupCard, textAlign: "center" }}>
        <div style={{ marginBottom: 8 }}><Sol size={44} /></div>
        <div style={{ ...S.logo, fontSize: "1.1em", marginBottom: 6 }}>{titulo}</div>
        <p style={{ color: "#A09880", fontSize: "0.86em", marginBottom: 24 }}>{sub}</p>

        {/* Pontos do PIN */}
        <div style={{ display: "flex", justifyContent: "center", gap: 16, marginBottom: 20 }}>
          {[0,1,2,3].map(i => (
            <div key={i} style={{ width: 16, height: 16, borderRadius: "50%", background: preenchidos > i ? "#F59E0B" : "transparent", border: `2px solid ${preenchidos > i ? "#F59E0B" : "#333"}`, transition: "all 0.15s" }} />
          ))}
        </div>

        {bloqueioActivo && <div role="alert" style={{ color: "#F59E0B", fontSize: "0.84em", marginBottom: 16, lineHeight: 1.5 }}>Demasiadas tentativas. {Number.isFinite(bloqueadoAteMs) ? `Tenta de novo depois das ${fmtDataHoraLuanda(info.bloqueadoAte)}.` : "Tenta de novo mais tarde."}</div>}
        {!bloqueioActivo && erro && <div style={{ color: "#EF4444", fontSize: "0.82em", marginBottom: 16 }}>{erro}</div>}
        {!bloqueioActivo && info && Number.isFinite(info.restantes) && info.restantes < 5 && <div style={{ color: "#8A8070", fontSize: "0.78em", marginBottom: 12 }}>Tentativas restantes: {info.restantes}</div>}

        {/* Teclado numérico */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, maxWidth: 260, margin: "0 auto" }}>
          {[1,2,3,4,5,6,7,8,9].map(n => (
            <button key={n} onClick={() => premir(String(n))}
              style={{ aspectRatio: "1", background: "#0D0D0D", border: "1px solid #1E1E1E", borderRadius: "50%", color: "#E8E0D0", fontSize: "1.4em", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              {n}
            </button>
          ))}
          {/* Biometria (só no modo entrar e se ativa) */}
          {modo === "entrar" && biometriaAtiva ? (
            <button onClick={onBiometria}
              style={{ aspectRatio: "1", background: "transparent", border: "none", cursor: "pointer", fontSize: "1.6em" }}><Icone nome="fingerprint" size={30} color="#F59E0B" /></button>
          ) : <div />}
          <button onClick={() => premir("0")}
            style={{ aspectRatio: "1", background: "#0D0D0D", border: "1px solid #1E1E1E", borderRadius: "50%", color: "#E8E0D0", fontSize: "1.4em", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
            0
          </button>
          <button onClick={apagar}
            style={{ aspectRatio: "1", background: "transparent", border: "none", color: "#8A8070", fontSize: "1.2em", cursor: "pointer", fontFamily: "inherit" }}>
            ⌫
          </button>
        </div>

        {modo === "entrar" && (
          <button onClick={onEsqueci}
            style={{ marginTop: 24, background: "transparent", border: "none", color: "#8A8070", fontSize: "0.82em", cursor: "pointer", fontFamily: "inherit" }}>
            {esqueciRotulo}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Estado do PIN por confirmar (a carregar ou erro): nunca se usa o PIN antigo sem o estado confirmado ─────────────
function PinEstadoScreen({ erro, onTentar, onSair }) {
  return (
    <div style={S.setup}>
      <div style={{ ...S.setupCard, textAlign: "center" }}>
        <div style={{ marginBottom: 8 }}><Sol size={44} /></div>
        {!erro ? <div style={{ color: "#A09880", fontSize: "0.9em" }}>A verificar a segurança da tua conta…</div> : (
          <>
            <div style={{ ...S.logo, fontSize: "1.05em", marginBottom: 8 }}>Não foi possível verificar o teu código</div>
            <p style={{ color: "#A09880", fontSize: "0.86em", marginBottom: 18, lineHeight: 1.5 }}>Verifica a ligação e tenta de novo. Por segurança, não abrimos a Klaco sem confirmar o estado do teu código.</p>
            <button onClick={onTentar} style={{ ...S.btn, marginBottom: 10 }}>Tentar de novo</button>
            <button onClick={onSair} style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "15px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit" }}>Sair da conta</button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Configurar, alterar ou recuperar o código (PIN) — Edge Function klaco-seguranca ─────────────────────────────────
// Fluxo: disponibilidade → iniciar (e-mail) → solicitar_otp → redefinir_pin. Sucesso só com ok:true, codigo "pin_actualizado" e
// autorizacao_consumida:true. OTP de exactamente 8 dígitos e PIN de exactamente 4, sempre como texto. Sem SMS.
// Uma autorização nunca é reutilizada para emitir de novo um OTP: para novo código cancela-se a anterior e cria-se outra.
const TEXTOS_PIN = {
  configurar_pin: { titulo: "Define o teu código", intro: "Para proteger o teu acesso, vamos enviar um código de 8 dígitos para o e-mail da tua conta." },
  alterar_pin: { titulo: "Alterar o teu código", intro: "Por segurança, confirmamos com um código de 8 dígitos enviado para o e-mail da tua conta." },
  recuperar_pin: { titulo: "Recuperar o teu código", intro: "Vamos enviar um código de 8 dígitos para o e-mail da tua conta para definires um código novo." },
};
// Re-renderiza quando passa a hora indicada pelo servidor (ex.: disponivel_em). Devolve true enquanto ainda falta esperar.
function useEspera(iso) {
  const [, f] = useState(0);
  const t = iso ? Date.parse(iso) : NaN;
  const activo = Number.isFinite(t) && t > Date.now();
  useEffect(() => {
    if (!activo) return;
    const id = setTimeout(() => f(n => n + 1), Math.max(300, t - Date.now() + 300));
    return () => clearTimeout(id);
  }, [iso, activo, t]);
  return activo;
}
// Chama onExpira quando passa a hora «expira_em» indicada pelo servidor (a autorização deixa de servir).
function useExpiracao(iso, activo, onExpira) {
  const cb = useRef(onExpira); cb.current = onExpira;
  useEffect(() => {
    const t = iso ? Date.parse(iso) : NaN;
    if (!activo || !Number.isFinite(t)) return;
    const id = setTimeout(() => cb.current(), Math.max(0, t - Date.now()));
    return () => clearTimeout(id);
  }, [iso, activo]);
}
const segCodigo = (r) => (r && r.dados && typeof r.dados.codigo === "string") ? r.dados.codigo : null;
const segSemResposta = (r) => r.tipo === "rede" || r.tipo === "sessao" || (r.tipo === "recusa" && (!r.status || r.status >= 500));   // resultado desconhecido
function PinSeguroScreen({ finalidade, uid, onConcluido, onFechar, onSair, onGuia }) {
  const [fase, setFase] = useState("verificar");     // verificar | indisponivel | intro | codigo | feito
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [autorizacao, setAutorizacao] = useState(null);
  const [otp, setOtp] = useState("");
  const [novo, setNovo] = useState("");
  const [conf, setConf] = useState("");
  const [info, setInfo] = useState({ expira: null, disponivel: null, restantes: null });
  const vivo = useRef(true);
  const emVoo = useRef(false);
  const autRef = useRef(null); autRef.current = autorizacao;
  const otpEmitido = useRef(false);               // já se pediu (ou pode ter sido emitido) um OTP nesta autorização
  const feitoRef = useRef(false);
  const aguardar = useEspera(info.disponivel);
  const txt = TEXTOS_PIN[finalidade] || TEXTOS_PIN.alterar_pin;
  const valido = (r) => vivo.current && (!r.uid || r.uid === uid);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      // Autorização aberta e não consumida: cancela-se uma única vez, sem esperar resposta.
      if (autRef.current != null && !feitoRef.current) segChamar("cancelar", { autorizacao_id: autRef.current }).catch(() => {});
    };
  }, []);
  useEffect(() => {
    (async () => {
      const [pe, se] = await Promise.all([pinEstadoLer(), segChamar("estado")]);
      if (!vivo.current || (pe.uid && pe.uid !== uid)) return;
      if (pe.estado !== "ok") { setAviso("Não foi possível verificar o estado do teu código. Tenta de novo."); setFase("indisponivel"); return; }
      const configurado = pe.dados.pin_configurado;
      const coerente = finalidade === "configurar_pin" ? !configurado : configurado;
      if (!segPinDisponivel(pe.dados, se) || !coerente) { setAviso("Esta opção não está disponível neste momento."); setFase("indisponivel"); return; }
      setFase("intro");
    })();
    // eslint-disable-next-line
  }, []);
  const mensagem = (r, geral) => (r.tipo === "rede" ? "Sem ligação ao servidor. Verifica a ligação e tenta de novo." : r.tipo === "sessao" ? "A tua sessão terminou. Entra de novo." : (r.msg || geral));
  const guardarInfo = (d) => setInfo(prev => ({
    expira: typeof (d && d.expira_em) === "string" ? d.expira_em : prev.expira,
    disponivel: typeof (d && d.disponivel_em) === "string" ? d.disponivel_em : prev.disponivel,
    restantes: numOuNulo(d && d.tentativas_restantes) !== null ? numOuNulo(d.tentativas_restantes) : prev.restantes,
  }));
  // Pede o código por e-mail. Com um OTP já emitido (ou de resultado desconhecido) cancela a autorização e cria outra.
  const enviarCodigo = async () => {
    if (emVoo.current) return;
    if (aguardar) return;
    emVoo.current = true; setOcupado(true); setAviso(null);
    try {
      let id = autRef.current;
      if (id != null && otpEmitido.current) {
        await segChamar("cancelar", { autorizacao_id: id }).catch(() => {});
        id = null; setAutorizacao(null); autRef.current = null; otpEmitido.current = false; setOtp("");
      }
      if (id == null) {
        const r = await segChamar("iniciar", { finalidade, metodo: "email" });
        if (!valido(r)) return;
        id = r.tipo === "ok" ? idAutorizacao(r.dados) : null;
        if (id == null) { guardarInfo(r.dados); setAviso(mensagem(r, "Não foi possível iniciar o pedido. Tenta de novo.")); return; }
        setAutorizacao(id); autRef.current = id;
      }
      const o = await segChamar("solicitar_otp", { autorizacao_id: id });
      if (!valido(o)) return;
      if (o.tipo === "ok") { otpEmitido.current = true; guardarInfo(o.dados); setOtp(""); setFase("codigo"); return; }
      guardarInfo(o.dados);
      otpEmitido.current = true;                                  // uma autorização só permite uma emissão: após falha a próxima tentativa usa autorização nova
      setAviso(mensagem(o, "Não foi possível enviar o código. Tenta de novo daqui a pouco."));
    } finally { emVoo.current = false; if (vivo.current) setOcupado(false); }
  };
  // A autorização terminou, expirou ou foi invalidada: limpam-se o identificador e o OTP.
  const limparAutorizacao = (aviso) => {
    if (autRef.current != null && !feitoRef.current) segChamar("cancelar", { autorizacao_id: autRef.current }).catch(() => {});   // quando possível
    setAutorizacao(null); autRef.current = null; otpEmitido.current = false; setOtp(""); setInfo(prev => ({ ...prev, expira: null, restantes: null }));
    if (aviso) setAviso(aviso);
  };
  useExpiracao(info.expira, autorizacao != null && fase === "codigo", () => { if (!emVoo.current) { limparAutorizacao("O código expirou. Pede um código novo."); setFase("intro"); } });
  const redefinir = async () => {
    if (emVoo.current) return;
    if (!/^\d{8}$/.test(otp)) return setAviso("Escreve o código de 8 dígitos que recebeste no e-mail.");
    if (!/^\d{4}$/.test(novo)) return setAviso("O teu código novo tem 4 dígitos.");
    if (novo !== conf) return setAviso("Os dois códigos novos não coincidem.");
    emVoo.current = true; setOcupado(true); setAviso(null);
    try {
      const r = await segChamar("redefinir_pin", { autorizacao_id: autRef.current, otp: String(otp), novo_pin: String(novo), confirmar_pin: String(conf) });
      if (!valido(r)) return;
      setNovo(""); setConf("");                                  // o PIN novo não fica em memória do ecrã depois do pedido
      const d = r.dados || {};
      if (r.tipo === "ok" && d.ok === true && d.codigo === "pin_actualizado" && d.autorizacao_consumida === true) {
        feitoRef.current = true; limparAutorizacao(null); setFase("feito");
        await onConcluido();                                      // volta a consultar klaco_pin_estado(): a migração só vale depois de confirmada pelo servidor
        return;
      }
      guardarInfo(d);
      const cod = segCodigo(r);
      if (cod === "otp_incorrecto" && !(numOuNulo(d.tentativas_restantes) === 0)) {   // a autorização mantém-se enquanto houver tentativas
        setAviso("Código do e-mail incorrecto. Confirma e tenta de novo." + (numOuNulo(d.tentativas_restantes) !== null ? ` Tentativas restantes: ${numOuNulo(d.tentativas_restantes)}.` : "")); return;
      }
      if (cod === "limite_tentativas" || cod === "otp_incorrecto") {   // autorização bloqueada: tem de se recomeçar com código novo
        limparAutorizacao("Demasiadas tentativas. Pede um código novo."); setFase("intro"); return;
      }
      if (r.tipo === "ok" || segSemResposta(r) || cod === "resultado_nao_confirmado") {
        feitoRef.current = true;
        autRef.current = null; otpEmitido.current = false;
        setAutorizacao(null); setOtp(""); setNovo(""); setConf("");
        setInfo(prev => ({ ...prev, expira: null, restantes: null }));
        setAviso("Não conseguimos confirmar a alteração. Por segurança, não repitas a operação. Volta a abrir esta opção para verificar o estado do teu código.");
        setFase("indisponivel"); return;
      }
      limparAutorizacao(mensagem(r, "Código inválido ou expirado. Pede um código novo.")); setFase("intro");   // recusa definitiva: a autorização deixa de servir
    } finally { emVoo.current = false; if (vivo.current) setOcupado(false); }
  };
  const campo = { ...S.input, textAlign: "center", letterSpacing: "0.3em", fontSize: "1.2em" };
  const caixaAviso = aviso && <div role="alert" style={{ color: "#EF4444", fontSize: "0.84em", marginBottom: 12, lineHeight: 1.5 }}>{aviso}</div>;
  return (
    <div style={S.setup}>
      <div style={S.setupCard}>
        <div style={{ ...S.logo, fontSize: "1.1em", marginBottom: 10 }}>{txt.titulo}</div>
        {fase === "verificar" && <div style={{ color: "#A09880", fontSize: "0.9em" }}>A verificar…</div>}
        {fase === "indisponivel" && (
          <>
            <p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.5, marginBottom: 16 }}>{aviso || "Esta opção não está disponível neste momento."}</p>
            {onFechar && <button onClick={onFechar} style={S.btn}>Voltar</button>}
          </>
        )}
        {fase === "intro" && (
          <>
            <p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 16 }}>{txt.intro}</p>
            {caixaAviso}
            <button onClick={enviarCodigo} disabled={ocupado || aguardar} style={{ ...S.btn, opacity: (ocupado || aguardar) ? 0.6 : 1, marginBottom: 10 }}>{ocupado ? "A enviar…" : aguardar ? `Disponível às ${fmtDataHoraLuanda(info.disponivel)}` : "Enviar código por e-mail"}</button>
          </>
        )}
        {fase === "codigo" && (
          <>
            <p style={{ color: "#A09880", fontSize: "0.88em", lineHeight: 1.5, marginBottom: 14 }}>Escreve o código que enviámos para o teu e-mail{info.expira ? ` (válido até ${fmtDataHoraLuanda(info.expira)})` : ""} e escolhe o teu código novo de 4 dígitos.</p>
            <div style={S.field}><label style={S.label}>CÓDIGO DO E-MAIL (8 DÍGITOS)</label>
              <input value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" maxLength={8} style={campo} /></div>
            <div style={S.field}><label style={S.label}>CÓDIGO NOVO (4 DÍGITOS)</label>
              <input value={novo} onChange={e => setNovo(e.target.value.replace(/\D/g, "").slice(0, 4))} type="password" inputMode="numeric" autoComplete="off" maxLength={4} style={campo} /></div>
            <div style={S.field}><label style={S.label}>CONFIRMA O CÓDIGO NOVO</label>
              <input value={conf} onChange={e => setConf(e.target.value.replace(/\D/g, "").slice(0, 4))} type="password" inputMode="numeric" autoComplete="off" maxLength={4} style={campo} /></div>
            {info.restantes !== null && <div style={{ color: "#8A8070", fontSize: "0.78em", marginBottom: 10 }}>Tentativas restantes: {info.restantes}</div>}
            {caixaAviso}
            <button onClick={redefinir} disabled={ocupado} style={{ ...S.btn, opacity: ocupado ? 0.6 : 1, marginBottom: 10 }}>{ocupado ? "A guardar…" : "Guardar código novo"}</button>
            <button onClick={enviarCodigo} disabled={ocupado || aguardar} style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "13px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.9em", cursor: (ocupado || aguardar) ? "default" : "pointer", fontFamily: "inherit", marginBottom: 10, opacity: (ocupado || aguardar) ? 0.5 : 1 }}>{aguardar ? `Novo código disponível às ${fmtDataHoraLuanda(info.disponivel)}` : "Enviar outro código"}</button>
          </>
        )}
        {fase === "feito" && (
          <>
            <p style={{ color: "#22C55E", fontSize: "0.95em", fontWeight: 700, lineHeight: 1.5, marginBottom: 12 }}>O teu código foi guardado.</p>
            {onFechar && <button onClick={onFechar} style={S.btn}>Concluir</button>}
          </>
        )}
        {onGuia && fase !== "feito" && <button onClick={onGuia} style={{ background: "transparent", border: "none", color: "#F59E0B", fontSize: "0.84em", cursor: "pointer", fontFamily: "inherit", padding: "6px 0", display: "block" }}>Como funciona</button>}
        {fase !== "feito" && (onFechar || onSair) && (
          <button onClick={onFechar || onSair} disabled={ocupado} style={{ background: "transparent", border: "none", color: "#8A8070", fontSize: "0.86em", cursor: "pointer", fontFamily: "inherit", marginTop: 6, padding: 6 }}>{onFechar ? "Cancelar" : "Sair da conta"}</button>
        )}
      </div>
    </div>
  );
}

// ── Eliminar conta (definitivo) — Edge Function klaco-seguranca ───────────────────────────────────────────────────
// Operações: estado → iniciar_eliminacao → solicitar_otp → confirmar_eliminacao. Só se confirma com ok:true, codigo "conta_eliminada" e
// conta_eliminada:true. Nunca se repete automaticamente uma operação de resultado desconhecido; pedidos pendentes, em processamento
// ou em análise e resultados incertos bloqueiam novas tentativas até o estado ser confirmado. A autorização fica ligada à sessão que a iniciou.
const SEG_INCONCLUSIVOS = ["pedido_requer_analise", "eliminacao_resultado_incerto", "resultado_nao_confirmado"];
async function sessaoIdAtual() {
  try {
    const s = await sessaoAtual();
    const t = s && s.access_token;
    const pl = JSON.parse(atob(String(t).split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return pl && pl.session_id ? String(pl.session_id) : null;
  } catch (e) { return null; }
}
function EliminarContaScreen({ uid, onVoltar, onEliminada, onGuia }) {
  const [fase, setFase] = useState("carregar");   // carregar | info | reautenticar | codigo | inconclusivo | sessao_terminada | feito
  const [est, setEst] = useState(null);           // estado interpretado
  const [erroEstado, setErroEstado] = useState(false);
  const [aceita, setAceita] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [autorizacao, setAutorizacao] = useState(null);
  const [otp, setOtp] = useState("");
  const [info, setInfo] = useState({ expira: null, disponivel: null, restantes: null });
  const [reCodigo, setReCodigo] = useState("");
  const [reEnviado, setReEnviado] = useState(false);
  const [conta, setConta] = useState({ email: null, phone: null });
  const vivo = useRef(true);
  const emVoo = useRef(false);
  const autRef = useRef(null); autRef.current = autorizacao;
  const sessaoAut = useRef(null);              // sessão (session_id do token) que iniciou a autorização
  const otpEmitido = useRef(false);
  const destrutivoFeito = useRef(false);       // a confirmação foi enviada com resultado desconhecido: não se repete sozinha
  const aguardar = useEspera(info.disponivel);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const valido = (r) => vivo.current && (!r.uid || r.uid === uid);
  const interpretar = (d) => ({
    disponivel: d.ok === true && d.edge_activa === true && d.eliminacao_disponivel === true && d.eliminacao_email_disponivel === true && d.eliminacao_execucao_disponivel === true,
    completo: typeof d.eliminacao_disponivel === "boolean",
    reconciliacao: d.eliminacao_reconciliacao_necessaria !== false,   // só serve se vier explicitamente false
    pedido: d.eliminacao_pedido_estado,
    subscricao: d.eliminacao_subscricao_activa === true,
    reembolso: d.reembolso_automatico === true,
  });
  const guardarInfo = (d) => setInfo(prev => ({
    expira: typeof (d && d.expira_em) === "string" ? d.expira_em : prev.expira,
    disponivel: typeof (d && d.disponivel_em) === "string" ? d.disponivel_em : prev.disponivel,
    restantes: numOuNulo(d && d.tentativas_restantes) !== null ? numOuNulo(d.tentativas_restantes) : prev.restantes,
  }));
  // Falha ao consultar o estado: a autorização de execução anteriormente apresentada deixa de valer (estado e autorização limpos).
  const invalidarExecucao = () => {
    const id = autRef.current;
    const sid = sessaoAut.current;
    autRef.current = null; sessaoAut.current = null; otpEmitido.current = false;
    setEst(null); setAutorizacao(null); setOtp(""); setAceita(false);
    setInfo(prev => ({ ...prev, expira: null, restantes: null }));
    if (id && sid && !destrutivoFeito.current) {
      sessaoIdAtual().then(actual => {
        if (actual === sid) return segChamar("cancelar", { autorizacao_id: id });
      }).catch(() => {});
    }
    setFase(f => ["info", "codigo", "reautenticar"].includes(f) ? "carregar" : f);
    setErroEstado(true);
  };
  // Estado actual e válido, lido imediatamente antes de iniciar ou confirmar a eliminação.
  const estadoActualPermite = async () => {
    const r = await segChamar("estado");
    if (!valido(r)) return false;
    if (r.tipo !== "ok") { invalidarExecucao(); setAviso(mensagem(r, "Não foi possível confirmar o estado da eliminação. Nada foi eliminado. Tenta de novo.")); return false; }
    const e = interpretar(r.dados);
    if (!e.completo) { invalidarExecucao(); setAviso("Não foi possível confirmar o estado da eliminação. Nada foi eliminado. Tenta de novo."); return false; }
    setEst(e);
    if (!e.disponivel || e.reconciliacao || !PEDIDO_ELIMINACAO_LIVRE.includes(e.pedido)) { invalidarExecucao(); setAviso("A eliminação não está disponível neste momento. Nada foi eliminado."); return false; }
    return true;
  };
  useExpiracao(info.expira, autorizacao != null && fase === "codigo", () => {
    if (!emVoo.current) {
      invalidarExecucao(); setAceita(false); setFase("carregar");
      setAviso("O código expirou. Pede um código novo.");
    }
  });
  const consultar = async () => {
    if (emVoo.current) return;
    emVoo.current = true; setErroEstado(false);
    try {
      const r = await segChamar("estado");
      if (!valido(r)) return;
      if (r.tipo === "sessao") { invalidarExecucao(); setFase(destrutivoFeito.current ? "sessao_terminada" : "carregar"); setErroEstado(!destrutivoFeito.current); return; }
      if (r.tipo !== "ok") { invalidarExecucao(); setErroEstado(true); return; }
      const e = interpretar(r.dados);
      if (!e.completo) { invalidarExecucao(); setErroEstado(true); return; }                 // resposta incompleta ≠ «sem pedido»
      setEst(e);
      // Depois de um resultado desconhecido, só se volta a permitir uma tentativa se o servidor disser, de forma explícita, que não há pedido.
      const livreExplicito = ["nenhum", "sem_pedido", "cancelado", "expirado"].includes(e.pedido);
      setFase(prev => prev === "carregar" ? "info" : (prev === "inconclusivo" && livreExplicito && e.disponivel && !e.reconciliacao) ? "info" : prev);
      if (destrutivoFeito.current && livreExplicito) { destrutivoFeito.current = false; setAutorizacao(null); otpEmitido.current = false; setOtp(""); }
    } finally { emVoo.current = false; }
  };
  useEffect(() => { consultar(); /* eslint-disable-next-line */ }, []);
  const pedidoEmCurso = est && !PEDIDO_ELIMINACAO_LIVRE.includes(est.pedido);
  const bloqueado = !est || !est.disponivel || est.reconciliacao || pedidoEmCurso;
  const mensagem = (r, geral) => (r.tipo === "rede" ? "Sem ligação ao servidor. Verifica a ligação e tenta de novo." : r.tipo === "sessao" ? "A tua sessão terminou. Entra de novo." : (r.msg || geral));

  // Autenticação recente (máx. 15 min no servidor; aqui 10, para sobrar tempo) pelo fluxo existente: código por e-mail ou telefone.
  const prepararAutorizacao = async () => {
    if (emVoo.current || bloqueado || !aceita) return;
    emVoo.current = true; setOcupado(true); setAviso(null);
    try {
      const a = await autenticacaoRecente();
      if (!vivo.current || a.uid !== uid) return;
      if (!a.recente) { setConta({ email: a.email, phone: a.phone }); setReEnviado(false); setReCodigo(""); setFase("reautenticar"); return; }
    } finally { emVoo.current = false; if (vivo.current) setOcupado(false); }
    await iniciarAutorizacao();
  };
  const enviarCodigoReauth = async () => {
    if (emVoo.current) return;
    emVoo.current = true; setOcupado(true); setAviso(null);
    try {
      const { error } = conta.email ? await supabase.auth.signInWithOtp({ email: conta.email, options: { shouldCreateUser: false } })
        : await supabase.auth.signInWithOtp({ phone: conta.phone, options: { shouldCreateUser: false } });
      if (!vivo.current) return;
      if (error) { setAviso("Não foi possível enviar o código. Tenta de novo daqui a pouco."); return; }
      setReEnviado(true);
    } catch (e) { if (vivo.current) setAviso("Não foi possível enviar o código. Verifica a ligação e tenta de novo."); }
    finally { emVoo.current = false; if (vivo.current) setOcupado(false); }
  };
  const verificarReauth = async () => {
    if (emVoo.current) return;
    if (reCodigo.length < 4) return setAviso("Escreve o código que recebeste.");
    emVoo.current = true; setOcupado(true); setAviso(null);
    let ok = false;
    try {
      const params = conta.email ? { email: conta.email, token: reCodigo, type: "email" } : { phone: conta.phone, token: reCodigo, type: "sms" };
      const { data, error } = await supabase.auth.verifyOtp(params);
      ok = !error && !!(data && data.user && data.user.id === uid);
      if (!ok && vivo.current) setAviso("Código inválido ou expirado. Confirma o código e tenta de novo.");
    } catch (e) { if (vivo.current) setAviso("Não foi possível confirmar o código. Tenta de novo."); }
    finally { emVoo.current = false; if (vivo.current) setOcupado(false); }
    if (ok && vivo.current) await iniciarAutorizacao();          // a autorização nasce já na sessão renovada e fica ligada a ela
  };
  // Cria uma autorização nova (cancelando a anterior, se houver) e pede o OTP. Nunca reutiliza uma autorização para novo OTP.
  const iniciarAutorizacao = async () => {
    if (emVoo.current || !vivo.current) return;
    emVoo.current = true; setOcupado(true); setAviso(null);
    let reler = false;
    try {
      let id = autRef.current;
      if (id != null && otpEmitido.current) { await segChamar("cancelar", { autorizacao_id: id }).catch(() => {}); id = null; setAutorizacao(null); autRef.current = null; otpEmitido.current = false; setOtp(""); }
      if (id == null) {
        if (!(await estadoActualPermite())) { if (vivo.current) setFase(f => (f === "reautenticar" ? "info" : f)); return; }
        const r = await segChamar("iniciar_eliminacao", { confirmacao: true, metodo: "email" });
        if (!valido(r)) return;
        id = r.tipo === "ok" ? idAutorizacao(r.dados) : null;
        if (id == null) {
          guardarInfo(r.dados);
          if (SEG_INCONCLUSIVOS.includes(segCodigo(r)) || segSemResposta(r)) { setFase("inconclusivo"); destrutivoFeito.current = true; return; }   // pode ter ficado um pedido: confirma-se o estado
          setFase("info"); setAviso(mensagem(r, "Não foi possível iniciar a eliminação. Nada foi eliminado.")); reler = true; return;
        }
        setAutorizacao(id); autRef.current = id; sessaoAut.current = await sessaoIdAtual();
      }
      const o = await segChamar("solicitar_otp", { autorizacao_id: id });
      if (!valido(o)) return;
      guardarInfo(o.dados);
      if (o.tipo !== "ok") { otpEmitido.current = true; setFase("codigo"); setAviso(mensagem(o, "Não foi possível enviar o código. Tenta de novo daqui a pouco.")); return; }   // uma autorização só permite uma emissão
      otpEmitido.current = true; setOtp(""); setFase("codigo");
    } finally { emVoo.current = false; if (vivo.current) setOcupado(false); }
    if (reler && vivo.current) consultar();                       // um pedido recusado pode ter criado um pedido pendente: relê-se o estado
  };
  const reenviarOtp = async () => { if (!aguardar) await iniciarAutorizacao(); };
const confirmar = async () => {
  if (emVoo.current || destrutivoFeito.current) return;

  if (!/^\d{8}$/.test(otp)) {
    return setAviso(
      "Escreve o código de 8 dígitos que recebeste no e-mail."
    );
  }

  const limparPedido = () => {
    autRef.current = null;
    sessaoAut.current = null;
    otpEmitido.current = false;
    setAutorizacao(null);
    setOtp("");
    setInfo(prev => ({
      ...prev,
      expira: null,
      restantes: null
    }));
  };

  emVoo.current = true;
  setOcupado(true);
  setAviso(null);

  try {
    const sid = await sessaoIdAtual();

    if (!vivo.current) return;

    if (!sid || !sessaoAut.current ||
        sid !== sessaoAut.current) {
      limparPedido();
      setEst(null);
      setAceita(false);
      setErroEstado(true);
      setFase("carregar");
      setAviso(
        "A tua sessão mudou. Por segurança, recomeça o pedido."
      );
      return;
    }

    const expira = Date.parse(info.expira || "");

    if (!Number.isFinite(expira) ||
        expira <= Date.now()) {
      limparPedido();
      setEst(null);
      setAceita(false);
      setErroEstado(true);
      setFase("carregar");
      setAviso(
        "O código expirou. Pede um código novo."
      );
      return;
    }

    if (!(await estadoActualPermite())) return;

    const aid = autRef.current;
    const sidActual = await sessaoIdAtual();

    if (!vivo.current) return;

    if (!aid || !sidActual ||
        sidActual !== sessaoAut.current ||
        expira <= Date.now()) {
      limparPedido();
      setEst(null);
      setAceita(false);
      setErroEstado(true);
      setFase("carregar");
      return;
    }

    const r = await segChamar(
      "confirmar_eliminacao",
      {
        confirmacao: true,
        autorizacao_id: aid,
        otp: String(otp)
      }
    );

    if (!valido(r)) return;

    const d = r.dados || {};
    const cod = segCodigo(r);

    if (
      r.tipo === "ok" &&
      d.ok === true &&
      d.codigo === "conta_eliminada" &&
      d.conta_eliminada === true
    ) {
      destrutivoFeito.current = true;
      limparPedido();
      setFase("feito");
      await onEliminada();
      return;
    }

    guardarInfo(d);

    if (cod === "otp_incorrecto") {
      const rest = numOuNulo(
        d.tentativas_restantes
      );

      if (rest !== null && rest > 0) {
        setOtp("");
        setAviso(
          `Código incorrecto. Tentativas restantes: ${rest}. Nada foi eliminado.`
        );
        return;
      }
    }

    if (
      SEG_INCONCLUSIVOS.includes(cod) ||
      segSemResposta(r) ||
      r.tipo === "ok"
    ) {
      destrutivoFeito.current = true;
      limparPedido();
      setEst(null);
      setFase("inconclusivo");
      return;
    }

    limparPedido();
    setEst(null);
    setAceita(false);
    setErroEstado(true);
    setFase("carregar");

    setAviso(
      mensagem(
        r,
        "A autorização terminou. Recomeça o pedido."
      )
    );

  } catch {
    if (vivo.current) {
      destrutivoFeito.current = true;
      limparPedido();
      setEst(null);
      setFase("inconclusivo");
    }
  } finally {
    emVoo.current = false;

    if (vivo.current) {
      setOcupado(false);
    }
  }
};
  const btnSec = { width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "14px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.92em", cursor: "pointer", fontFamily: "inherit", marginBottom: 10 };
  const caixaAviso = aviso && <div role="alert" style={{ color: "#EF4444", fontSize: "0.84em", marginBottom: 12, lineHeight: 1.5 }}>{aviso}</div>;
  const campo = { ...S.input, textAlign: "center", letterSpacing: "0.25em", fontSize: "1.15em" };
  return (
    <div style={S.setup}>
      <div style={S.setupCard}>
        {fase !== "feito" && <button onClick={onVoltar} disabled={ocupado} style={{ background: "transparent", border: "none", color: "#8A8070", fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit", marginBottom: 14, padding: 0 }}>‹ Definições</button>}
        <div style={{ ...S.logo, fontSize: "1.1em", marginBottom: 10 }}>Eliminar conta</div>
        {onGuia && fase !== "feito" && <button onClick={onGuia} style={{ background: "transparent", border: "none", color: "#F59E0B", fontSize: "0.84em", cursor: "pointer", fontFamily: "inherit", padding: "0 0 10px", display: "block" }}>Como funciona</button>}
        {fase === "carregar" && (erroEstado ? (
          <>
            <p style={{ color: "#EF4444", fontSize: "0.88em", lineHeight: 1.5, marginBottom: 14 }}>Não foi possível verificar se podes eliminar a conta. Nada foi alterado. Verifica a ligação e tenta de novo.</p>
            <button onClick={() => { setErroEstado(false); consultar(); }} style={S.btn}>Tentar de novo</button>
          </>
        ) : <div style={{ color: "#A09880", fontSize: "0.9em" }}>A verificar…</div>)}
        {fase === "info" && est && (
          <>
            {!est.disponivel && <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 14, fontSize: "0.86em", lineHeight: 1.5, background: "#F59E0B1F", color: "#F59E0B" }}>A eliminação de conta não está disponível neste momento. Tenta mais tarde ou fala com o suporte.</div>}
            {est.disponivel && est.reconciliacao && <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 14, fontSize: "0.86em", lineHeight: 1.5, background: "#F59E0B1F", color: "#F59E0B" }}>A tua conta tem uma verificação pendente e não pode ser eliminada agora. Fala com o suporte.</div>}
            {est.disponivel && !est.reconciliacao && pedidoEmCurso && <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 14, fontSize: "0.86em", lineHeight: 1.5, background: "#F59E0B1F", color: "#F59E0B" }}>Já existe um pedido de eliminação em curso. Não podes iniciar outro até estar concluído. Fala com o suporte se precisares.</div>}
            <p style={{ color: "#E8E0D0", fontSize: "0.92em", lineHeight: 1.6, marginBottom: 10 }}>Eliminar a conta é <b>definitivo</b>. Não é possível desfazer.</p>
            <ul style={{ color: "#A09880", fontSize: "0.86em", lineHeight: 1.6, margin: "0 0 14px", paddingLeft: 18 }}>
              <li>Perdes o acesso à Klaco e aos teus dados financeiros.</li>
              {est.subscricao && <li>Tens uma subscrição activa: ao eliminar a conta, deixas de a poder usar.</li>}
              {!est.reembolso && <li>Não há reembolso automático do que já pagaste.</li>}
              <li>Alguns registos podem ser conservados por obrigações legais.</li>
            </ul>
            {caixaAviso}
            {!bloqueado && (
              <>
                <button onClick={() => setAceita(v => !v)} aria-pressed={aceita} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: aceita ? "#EF44440F" : "#0A0A0A", border: `1px solid ${aceita ? "#EF4444" : "#1E1E1E"}`, borderRadius: 14, padding: "14px", cursor: "pointer", fontFamily: "inherit", textAlign: "left", marginBottom: 12 }}>
                  <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${aceita ? "#EF4444" : "#3A3A3A"}`, background: aceita ? "#EF4444" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{aceita && <Icone nome="check" size={12} color="#fff" sw={3.2} />}</div>
                  <span style={{ color: "#E8E0D0", fontSize: "0.88em", lineHeight: 1.4 }}>Percebo que a eliminação é definitiva e quero eliminar a minha conta.</span>
                </button>
                <button onClick={prepararAutorizacao} disabled={!aceita || ocupado} style={{ width: "100%", background: "#EF4444", border: "none", borderRadius: 14, padding: "15px", color: "#fff", fontWeight: 800, fontSize: "0.95em", cursor: aceita && !ocupado ? "pointer" : "default", fontFamily: "inherit", opacity: aceita && !ocupado ? 1 : 0.5, marginBottom: 10 }}>{ocupado ? "A preparar…" : "Continuar"}</button>
              </>
            )}
            <button onClick={onVoltar} style={btnSec}>Cancelar</button>
          </>
        )}
        {fase === "reautenticar" && (
          <>
            <p style={{ color: "#A09880", fontSize: "0.88em", lineHeight: 1.6, marginBottom: 14 }}>Para a tua segurança, confirma que és tu. {!reEnviado ? `Vamos enviar um código para ${mascarar(conta.email || conta.phone)}.` : "Escreve o código que recebeste."}</p>
            {caixaAviso}
            {!reEnviado ? <button onClick={enviarCodigoReauth} disabled={ocupado || (!conta.email && !conta.phone)} style={{ ...S.btn, opacity: ocupado ? 0.6 : 1, marginBottom: 10 }}>{ocupado ? "A enviar…" : "Enviar código"}</button> : (
              <>
                <div style={S.field}><label style={S.label}>CÓDIGO</label><input value={reCodigo} onChange={e => setReCodigo(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="one-time-code" style={campo} /></div>
                <button onClick={verificarReauth} disabled={ocupado} style={{ ...S.btn, opacity: ocupado ? 0.6 : 1, marginBottom: 10 }}>{ocupado ? "A confirmar…" : "Confirmar"}</button>
              </>
            )}
            <button onClick={onVoltar} disabled={ocupado} style={btnSec}>Cancelar</button>
          </>
        )}
        {fase === "codigo" && (
          <>
            <p style={{ color: "#A09880", fontSize: "0.88em", lineHeight: 1.6, marginBottom: 14 }}>Enviámos um código para o teu e-mail. Escreve-o para confirmar a eliminação definitiva da conta.</p>
            <div style={S.field}><label style={S.label}>CÓDIGO DO E-MAIL (8 DÍGITOS)</label><input value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" maxLength={8} style={campo} /></div>
            {info.restantes !== null && <div style={{ color: "#8A8070", fontSize: "0.78em", marginBottom: 10 }}>Tentativas restantes: {info.restantes}</div>}
            {caixaAviso}
            <button onClick={confirmar} disabled={ocupado || destrutivoFeito.current} style={{ width: "100%", background: "#EF4444", border: "none", borderRadius: 14, padding: "15px", color: "#fff", fontWeight: 800, fontSize: "0.95em", cursor: ocupado ? "default" : "pointer", fontFamily: "inherit", opacity: ocupado ? 0.6 : 1, marginBottom: 10 }}>{ocupado ? "A eliminar…" : "Eliminar a minha conta"}</button>
            <button onClick={reenviarOtp} disabled={ocupado || aguardar} style={{ ...btnSec, opacity: (ocupado || aguardar) ? 0.5 : 1 }}>{aguardar ? `Novo código disponível às ${fmtDataHoraLuanda(info.disponivel)}` : "Enviar outro código"}</button>
            <button onClick={onVoltar} disabled={ocupado} style={btnSec}>Cancelar</button>
          </>
        )}
        {fase === "inconclusivo" && (
          <>
            <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 14, fontSize: "0.86em", lineHeight: 1.5, background: "#F59E0B1F", color: "#F59E0B" }}>Não conseguimos confirmar se a conta foi eliminada. Não tentes de novo. Consulta o estado ou fala com o suporte.</div>
            {est && pedidoEmCurso && <p style={{ color: "#A09880", fontSize: "0.84em", marginBottom: 12 }}>O pedido de eliminação ainda está em curso.</p>}
            <button onClick={consultar} disabled={ocupado} style={S.btn}>Consultar estado</button>
          </>
        )}
        {fase === "sessao_terminada" && (
          <>
            <p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 14 }}>A tua sessão terminou. Se a eliminação tiver sido concluída, a conta já não existe. Entra de novo para confirmar.</p>
            <button onClick={onEliminada} style={S.btn}>Continuar</button>
          </>
        )}
        {fase === "feito" && <p style={{ color: "#22C55E", fontSize: "0.95em", fontWeight: 700 }}>A tua conta foi eliminada.</p>}
      </div>
    </div>
  );
}

// ── Páginas legais (Termos de Uso, Política de Reembolso, Política de Segurança) ──
// Os textos vivem em src/legal.js (transcrição fiel do PDF oficial). **texto** = negrito.
// Os campos entre parênteses rectos aparecem tal como estão no PDF.
function textoLegal(str) {
  return String(str).split(/(\*\*.*?\*\*)/g).map((parte, i) =>
    /^\*\*.*\*\*$/.test(parte)
      ? <b key={i} style={{ color: "#E8E0D0", fontWeight: 700 }}>{parte.slice(2, -2)}</b>
      : parte);
}
function BlocoLegal({ bloco }) {
  const pStyle = { fontSize: "0.92em", color: "#C9C0AE", lineHeight: 1.65, margin: "0 0 10px" };
  if (bloco.p) return <p style={pStyle}>{textoLegal(bloco.p)}</p>;
  if (bloco.l || bloco.ol) {
    const itens = bloco.l || bloco.ol;
    const Tag = bloco.ol ? "ol" : "ul";
    return (
      <Tag style={{ ...pStyle, paddingLeft: 20 }}>
        {itens.map((it, i) => <li key={i} style={{ marginBottom: 6 }}>{textoLegal(it)}</li>)}
      </Tag>
    );
  }
  if (bloco.tabela) {
    return (
      <div style={{ border: "1px solid #1F1F1F", borderRadius: 12, overflow: "hidden", marginBottom: 12 }}>
        {[bloco.tabela.cab, ...bloco.tabela.linhas].map((linha, i) => (
          <div key={i} style={{ display: "flex", borderTop: i ? "1px solid #1F1F1F" : "none", background: i ? "transparent" : "#141414" }}>
            {linha.map((cel, j) => (
              <div key={j} style={{ flex: j === 1 ? 2 : 1, padding: "10px 12px", fontSize: "0.84em", lineHeight: 1.45, color: i ? "#C9C0AE" : "#8A8070", fontWeight: i ? 400 : 700 }}>{cel}</div>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return null;
}
// Cabeçalho (Voltar) e rodapé ficam fora da zona que faz scroll, por isso estão sempre visíveis,
// e respeitam as áreas seguras do ecrã (notch / barra de estado / barra inferior).
// leituraObrigatoria + onConcluir (só para os Termos de Uso): o botão "Concluir leitura" só aparece
// quando o scroll chega realmente ao fim do documento.
function DocumentoLegal({ docId, onFechar, onAbrir, docs = DOCS_LEGAIS, leituraObrigatoria = false, onConcluir }) {
  const doc = docs[docId];
  const topo = useRef(null);
  const [chegouAoFim, setChegouAoFim] = useState(false);
  const exigeLeitura = leituraObrigatoria && docId === "termos" && typeof onConcluir === "function";
  const verFim = () => {
    const el = topo.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 16) setChegouAoFim(true);
  };
  useEffect(() => {
    const verificar = () => {
      const el = topo.current;
      if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 16) setChegouAoFim(true);
    };
    setChegouAoFim(false);
    try { if (topo.current) topo.current.scrollTop = 0; } catch (e) {}
    const t = setTimeout(verificar, 50);   // documento mais curto do que o ecrã: já está no fim
    window.addEventListener("resize", verificar);
    return () => { clearTimeout(t); window.removeEventListener("resize", verificar); };
  }, [docId]);
  if (!doc) return null;
  const outros = ORDEM_DOCS_LEGAIS.filter(id => id !== docId);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#080808", display: "flex", flexDirection: "column" }}>
      <div style={{ flexShrink: 0, background: "#080808", borderBottom: "1px solid #141414", paddingTop: "env(safe-area-inset-top, 0px)", paddingLeft: "env(safe-area-inset-left, 0px)", paddingRight: "env(safe-area-inset-right, 0px)" }}>
        <div style={{ ...S.topBar, maxWidth: 480, margin: "0 auto", padding: "12px 16px 12px", gap: 8 }}>
          <button onClick={onFechar} style={{ ...S.backBtn, whiteSpace: "nowrap", flexShrink: 0 }}>← Voltar</button>
          <div style={{ ...S.screenTitle, whiteSpace: "nowrap" }}>Informações legais</div>
          <div style={{ width: 60, flexShrink: 1 }} />
        </div>
      </div>
      <div ref={topo} onScroll={exigeLeitura ? verFim : undefined}
        style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", paddingLeft: "env(safe-area-inset-left, 0px)", paddingRight: "env(safe-area-inset-right, 0px)", paddingBottom: exigeLeitura ? 0 : "env(safe-area-inset-bottom, 0px)" }}>
      <div style={{ maxWidth: 480, margin: "0 auto" }}>
        <div style={{ padding: "16px 20px 48px" }}>
          <h1 style={{ fontSize: "1.45em", fontWeight: 800, color: "#E8E0D0", margin: "4px 0 6px", letterSpacing: "-0.02em" }}>{doc.titulo}</h1>
          {doc.intro && <p style={{ fontSize: "0.98em", color: "#E8E0D0", lineHeight: 1.6, margin: "8px 0 10px" }}>{doc.intro}</p>}
          {doc.versaoTexto && <div style={{ fontSize: "0.82em", color: "#8A8070", fontStyle: "italic", marginBottom: 22 }}>{doc.versaoTexto}</div>}
          {!doc.intro && !doc.versaoTexto && <div style={{ height: 12 }} />}
          {doc.seccoes.map((sec, i) => (
            <div key={i} style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: "1.02em", fontWeight: 800, color: "#E8E0D0", margin: "0 0 10px" }}>{sec.t}</h2>
              {sec.blocos.map((b, j) => <BlocoLegal key={j} bloco={b} />)}
            </div>
          ))}
          <div style={{ borderTop: "1px solid #1A1A1A", paddingTop: 18, marginTop: 8 }}>
            <div style={{ ...S.label, marginBottom: 10 }}>VÊ TAMBÉM</div>
            {outros.map(id => (
              <button key={id} onClick={() => onAbrir(id)}
                style={{ display: "block", width: "100%", textAlign: "left", background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 12, padding: "13px 14px", marginBottom: 8, color: "#F59E0B", fontWeight: 700, fontSize: "0.9em", cursor: "pointer", fontFamily: "inherit" }}>
                {docs[id] ? docs[id].titulo : id}
              </button>
            ))}
          </div>
        </div>
      </div>
      </div>
      {exigeLeitura && (
        <div style={{ flexShrink: 0, background: "#080808", borderTop: "1px solid #141414", padding: "12px 16px", paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
          <div style={{ maxWidth: 448, margin: "0 auto" }}>
            {chegouAoFim ? (
              <button onClick={onConcluir} style={S.btn}>Concluir leitura</button>
            ) : (
              <div style={{ fontSize: "0.85em", color: "#8A8070", textAlign: "center", padding: "10px 0" }}>Desliza até ao fim para concluir a leitura</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
// Visto de aceitação dos Termos (desmarcado por defeito). "Termos de Uso" abre o documento completo.
// bloqueado=true: os Termos ainda não foram lidos até ao fim; o visto não pode ser marcado.

function VistoTermos({ marcado, onMudar, onAbrir, bloqueado = false }) {
  const link = {
    color: "#F59E0B",
    fontWeight: 700,
    textDecoration: "underline",
    cursor: "pointer",
    background: "none",
    border: "none",
    padding: 0,
    fontFamily: "inherit",
    fontSize: "inherit"
  };

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <button
          type="button"
          role="checkbox"
          aria-checked={marcado}
          aria-disabled={bloqueado}
          disabled={bloqueado}
          aria-label="Li e aceito os Termos de Uso da KLACO"
          onClick={() => {
            if (!bloqueado) onMudar(!marcado);
          }}
          style={{
            width: 24,
            height: 24,
            flexShrink: 0,
            borderRadius: 7,
            border: `2px solid ${marcado ? "#F59E0B" : "#5A5245"}`,
            background: marcado ? "#F59E0B" : "transparent",
            cursor: bloqueado ? "not-allowed" : "pointer",
            opacity: bloqueado ? 0.4 : 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 0,
            marginTop: 1
          }}
        >
          {marcado && (
            <Icone nome="check" size={15} style={{ color: "#1A1203" }} />
          )}
        </button>

        <div style={{
          fontSize: "0.88em",
          color: "#C9C0AE",
          lineHeight: 1.5
        }}>
          Li e aceito os{" "}
          <button
            type="button"
            style={link}
            onClick={() => onAbrir("termos")}
          >
            Termos de Uso
          </button>{" "}
          da KLACO.
        </div>
      </div>
    </div>
  );
}

// Confirmação obrigatória da versão legal vigente (registo sem aceitação gravada, login ou reabertura
// da app). Mostra os textos da versão "versao" (docs) e regista exactamente essa versão.
// Só fecha depois de o Supabase confirmar a gravação (onAceite volta a verificar o estado).
function AceitarTermosModal({ versao, docs, onAceite, onSair }) {
  const [marcado, setMarcado] = useState(false);
  const [termosLidos, setTermosLidos] = useState(false); // Termos percorridos até ao fim
  const [doc, setDoc] = useState(null);
  const [aGravar, setAGravar] = useState(false);
  const [erro, setErro] = useState("");
  const confirmar = async () => {
    if (!marcado || aGravar) return;
    setAGravar(true); setErro("");
    const r = await aceitarTermos(versao);
    setAGravar(false);
    if (r.ok || r.codigo === "versao_nao_vigente") onAceite();   // volta a verificar no servidor
    else setErro("Não foi possível registar. Verifica a internet e tenta de novo.");
  };
  return (
    <>
      <div style={{ ...S.modalOverlay, zIndex: 2500 }}>
        <div style={S.modalCard}>
          <div style={{ ...S.logo, fontSize: "1.15em", textAlign: "center", marginBottom: 8 }}>Antes de continuares</div>
          <p style={{ fontSize: "0.9em", color: "#A09880", lineHeight: 1.6, textAlign: "center", marginBottom: 18 }}>
            Para usares a Klaco, precisas de ler e aceitar os Termos de Uso.
          </p>
          <div style={{ fontSize: "0.8em", color: "#8A8070", textAlign: "center", marginTop: -8, marginBottom: 16 }}>Versão {versao}</div>
          <VistoTermos marcado={marcado} onMudar={setMarcado} onAbrir={setDoc} bloqueado={!termosLidos} />
          {erro && <div style={{ fontSize: "0.82em", color: "#EF4444", marginBottom: 10 }}>{erro}</div>}
          <button disabled={!marcado || aGravar} onClick={confirmar} style={{ ...S.btn, opacity: (marcado && !aGravar) ? 1 : 0.4 }}>
            {aGravar ? "Um momento…" : "Continuar"}
          </button>
          <button onClick={onSair}
            style={{ width: "100%", background: "transparent", border: "none", color: "#BDB3A0", fontSize: 14, cursor: "pointer", fontFamily: "inherit", marginTop: 12, padding: 6 }}>
            Sair da conta
          </button>
        </div>
      </div>
      {doc && <DocumentoLegal docId={doc} docs={docs} onFechar={() => setDoc(null)} onAbrir={setDoc}
        leituraObrigatoria={!termosLidos} onConcluir={() => { setTermosLidos(true); setDoc(null); }} />}
    </>
  );
}

function AuthScreen({ onAuth }) {
  const [modo, setModo] = useState("inicio"); // inicio | criar | entrar
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState("");
  const [aLigar, setALigar] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false); // desmarcado por defeito
  const [termosLidos, setTermosLidos] = useState(false);     // Termos percorridos até ao fim
  const [docLegal, setDocLegal] = useState(null);

  // Identificador: aceita EMAIL ou TELEFONE (em Angola muitos não têm email).
  const val = email.trim();
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  const telLimpo = val.replace(/[\s\-()]/g, "").replace(/^\+?244/, "");
  const telValido = /^9\d{8}$/.test(telLimpo);
  const idValido = emailValido || telValido;

  const traduzErro = (m) => {
    if (!m) return "Algo correu mal. Tenta de novo.";
    if (/already registered|already exists/i.test(m)) return "Já existe uma conta com estes dados. Tenta entrar.";
    return "Não foi possível concluir. Verifica os dados e tenta de novo.";
  };

  // ── Criar conta / Entrar — SEM PASSWORD ──
  // A conta identifica-se pelo telefone/email; a proteção do acesso é o PIN (ecrã seguinte).
  // [DEV] Ligação ao Supabase Auth sem password:
  //   - TELEFONE: usar signInWithOtp para criar/associar a conta. No cadastro normal,
  //     seguimos direto para o PIN (o código só é pedido em recuperação/novo aparelho).
  //   - EMAIL: idem (magic link / OTP por email). A password foi removida.
  //   Nota: pode exigir ajuste nas definições do Supabase (permitir signup sem password).
  // Fluxo OTP real do Supabase. O código (OTP) é enviado UMA vez, para criar a
  // sessão real — é isso que gera o auth.uid() e faz o trigger criar o perfil.
  const [otpEnviado, setOtpEnviado] = useState(false);
  const [otpCodigo, setOtpCodigo] = useState("");
  const [identGuardado, setIdentGuardado] = useState("");
  const [ehEmail, setEhEmail] = useState(false);

  const submeter = async (novaConta) => {
    setErro("");
    if (!idValido) { setErro("Escreve um email ou número de telefone válido."); return; }
    if (novaConta && !aceitouTermos) { setErro("Para criares a conta, tens de aceitar os Termos de Uso."); return; }
    // O visto fica pendente neste aparelho; a aceitação só é gravada no servidor (com a hora do
    // servidor) depois de o código de confirmação criar a sessão. "Entrar" nunca regista aceitação.
    try {
      if (novaConta) window.localStorage.setItem(CHAVE_TERMOS_PENDENTE, LEGAL_VERSAO);
      else window.localStorage.removeItem(CHAVE_TERMOS_PENDENTE);
    } catch (e) {}
    setALigar(true);
    const origem = lerOrigem(); // canal guardado (ou null: então não se envia nada)
    try {
      if (emailValido) {
        // Email: OTP por email (código). O Supabase cria/associa o utilizador.
        const { error } = await supabase.auth.signInWithOtp({
          email: val,
          options: {
            shouldCreateUser: novaConta,
            ...(novaConta && origem ? { data: { origem } } : {}),
          },
        });
        if (error) { setErro(traduzErro(error.message)); return; }
        setIdentGuardado(val); setEhEmail(true); setOtpEnviado(true);
      } else {
        // Telefone: OTP por SMS/WhatsApp (conforme configurado no Supabase).
        const phone = normalizarTelefone(val);
           const { error } = await supabase.auth.signInWithOtp({
              phone,
              options: {
                shouldCreateUser: novaConta,
                ...(novaConta && origem ? { data: { origem } } : {}),
              },
            });
        if (error) { setErro(traduzErro(error.message)); return; }
        setIdentGuardado(phone); setEhEmail(false); setOtpEnviado(true);
      }
    } catch (e) {
      setErro(traduzErro(e?.message));
    } finally { setALigar(false); }
  };

  // Verificar o código OTP → cria a sessão real → user.id real → trigger cria o perfil
  const verificarOtp = async () => {
    setErro("");
    if (otpCodigo.length < 4) { setErro("Escreve o código que recebeste."); return; }
    setALigar(true);
    try {
      const params = ehEmail
        ? { email: identGuardado, token: otpCodigo, type: "email" }
        : { phone: identGuardado, token: otpCodigo, type: "sms" };
      const { data, error } = await supabase.auth.verifyOtp(params);
      if (error) { setErro(traduzErro(error.message)); return; }
      if (data?.user) {
        // Garantir o perfil (o trigger já o cria; isto reforça nome/dados quando houver)
        await upsertPerfil(data.user, ehEmail ? { email: identGuardado } : { telefone: identGuardado });
        await guardarOrigemRegisto(data.user);
        await registarAceitacaoPendente();
        onAuth(data.user.email || data.user.phone || identGuardado, data.user);
      } else {
        setErro("Não foi possível confirmar. Tenta de novo.");
      }
    } catch (e) {
      setErro(traduzErro(e?.message));
    } finally { setALigar(false); }
  };

  const campoId = (comDica) => (
    <div style={S.field}>
      <label style={S.label}>EMAIL OU TELEFONE</label>
      <input type="text" inputMode="text" autoCapitalize="none" value={email}
        onChange={e => setEmail(e.target.value)} placeholder="" style={S.input} />
      {comDica && (
        <div style={{ fontSize: "0.72em", color: "#8A8070", marginTop: 6 }}>
          Podes usar o teu email ou o teu número de telefone.
        </div>
      )}
    </div>
  );
  const campoEmail = campoId(true);
  const msgErro = erro && (
    <div style={{ fontSize: "0.82em", color: "#EF4444", marginBottom: 12 }}>{erro}</div>
  );

  return (
    <div style={S.setup}>
      <div style={S.setupCard}>
        <div style={{ ...S.logo, display: "flex", alignItems: "center", gap: 8 }}><Sol size={24} /> Klaco</div>

        {modo === "inicio" && !otpEnviado && (
          <>
            <h2 style={S.setupTitle}>Agora sabes o que fazer com o teu dinheiro</h2>
            <p style={{ ...S.setupSub, marginBottom: 28 }}>Cria a tua conta e descobre, todos os dias, quanto podes gastar.</p>
            <button onClick={() => { setModo("criar"); setErro(""); }} style={{ ...S.btn, marginBottom: 12 }}>Criar conta</button>
            <button onClick={() => { setModo("entrar"); setErro(""); }}
              style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "15px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit" }}>
              Já tenho conta
            </button>
          </>
        )}

        {otpEnviado && (
          <>
            <h2 style={S.setupTitle}>Confirma o código</h2>
            <p style={{ ...S.setupSub, marginBottom: 20 }}>
              Enviámos um código para {identGuardado}. Escreve-o aqui para confirmares a tua conta.
            </p>
            <div style={S.field}>
              <label style={S.label}>CÓDIGO</label>
              <input type="text" inputMode="numeric" value={otpCodigo}
                onChange={e => setOtpCodigo(e.target.value.replace(/\D/g, ""))}
                placeholder="000000" style={S.input} maxLength={8} autoFocus />
            </div>
            {msgErro}
            <button onClick={verificarOtp} disabled={aLigar}
              style={{ ...S.btn, opacity: (otpCodigo.length >= 4 && !aLigar) ? 1 : 0.5, marginBottom: 12 }}>
              {aLigar ? "A confirmar…" : "Confirmar"}
            </button>
            <button onClick={() => { setOtpEnviado(false); setOtpCodigo(""); setErro(""); }}
              style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit" }}>
              ← Voltar
            </button>
          </>
        )}

       
            {modo === "criar" && !otpEnviado && (
              <>
                <h2 style={S.setupTitle}>
                  O teu dinheiro ao teu controlo.
                </h2>
            
                <p style={{ ...S.setupSub, marginBottom: 8 }}>
                  Criar a tua conta
                </p>
            
                <p style={{ ...S.setupSub, marginBottom: 16 }}>
                  Insere o teu email ou telefone
                </p>
            
                <div style={S.field}>
                  <input
                    type="text"
                    inputMode="text"
                    autoCapitalize="none"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="Email ou telefone"
                    style={S.input}
                  />
                </div>
            
                <VistoTermos
                  marcado={aceitouTermos}
                  onMudar={(v) => {
                    setAceitouTermos(v);
                    setErro("");
                  }}
                  onAbrir={setDocLegal}
                  bloqueado={!termosLidos}
                />
            
                {msgErro}
            
                <button
                  onClick={() => submeter(true)}
                  disabled={aLigar || !aceitouTermos}
                  style={{
                    ...S.btn,
                    opacity: (idValido && aceitouTermos && !aLigar) ? 1 : 0.5,
                    marginBottom: 12
                  }}
                >
                  {aLigar ? "Um momento…" : "Continuar"}
                </button>
            
                <button
                  onClick={() => {
                    setModo("inicio");
                    setErro("");
                  }}
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    color: "#8A8070",
                    fontSize: "0.85em",
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  ← Voltar
                </button>
              </>
            )}

        {modo === "entrar" && !otpEnviado && (
          <>
            <h2 style={S.setupTitle}>Bem-vindo de volta</h2>
            <p style={{ ...S.setupSub, marginBottom: 20 }}>Escreve o email ou telefone da tua conta.</p>
            {campoEmail}
            {msgErro}
            <button onClick={() => submeter(false)} disabled={aLigar}
              style={{ ...S.btn, opacity: (idValido && !aLigar) ? 1 : 0.5, marginBottom: 10 }}>
              {aLigar ? "Um momento…" : "Continuar"}
            </button>
            <button onClick={() => { setModo("inicio"); setErro(""); }}
              style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit", marginTop: 4 }}>
              ← Voltar
            </button>
          </>
        )}
      </div>
      {docLegal && <DocumentoLegal docId={docLegal} onFechar={() => setDocLegal(null)} onAbrir={setDocLegal}
        leituraObrigatoria={!termosLidos} onConcluir={() => { setTermosLidos(true); setDocLegal(null); }} />}
    </div>
  );
}

function SetupScreen({ onComplete }) {
  const [step, setStep] = useState(0);
  const [nome, setNome] = useState("");
  const [salario, setSalario] = useState("");
  const [salarioDisplay, setSalarioDisplay] = useState("");
  const [dataRecebimento, setDataRecebimento] = useState(todayStr());
  const [proximoPagamento, setProximoPagamento] = useState("");
  const [semEntradaInicial, setSemEntradaInicial] = useState(false); // começou agora
  const [rendimentoVariavel, setRendimentoVariavel] = useState(false); // salário muda de mês para mês

  const handleSalarioChange = (raw) => {
    const { valor, display } = parseValorInput(raw);
    setSalario(valor ? String(valor) : "");
    setSalarioDisplay(display);
  };

  const sal = parseFloat(salario) || 0;
  const datasValidas = semEntradaInicial
    ? (!!proximoPagamento && proximoPagamento > todayStr())
    : (!!dataRecebimento && !!proximoPagamento && proximoPagamento > todayStr());
  const primeiroNome = nome.trim().split(" ")[0];

  const steps = [
    // Passo 0 — nome
    {
      title: "Como preferes que te chame?",
      subtitle: "Para tornar esta experiência tua",
      valid: nome.trim().length >= 2,
      body: (
        <div>
          <input
            autoFocus
            type="text"
            value={nome}
            onChange={e => setNome(e.target.value)}
            placeholder="O teu nome"
            style={{ ...S.dateInput, fontSize: "1.3em", fontWeight: 700, padding: "16px 20px", letterSpacing: "-0.01em" }}
          />
          {nome.trim().length >= 2 && (
            <div style={{ marginTop: 16, fontSize: "0.92em", color: "#8A8070", textAlign: "center" }}>
              Olá, <span style={{ color: "#F59E0B", fontWeight: 700 }}>{primeiroNome}</span>
            </div>
          )}
        </div>
      ),
    },
    // Passo 1 — rendimento
    {
      title: "Quanto recebes por mês?",
      subtitle: "Inclui tudo que entra — salário, negócio, rendas",
      hint: sal > 0 ? null : "Escreve o valor e avança",
      valid: sal > 0,
      body: (
        <div>
          <div style={S.inputGroup}>
            <span style={S.currency}>Kz</span>
            <input
              autoFocus
              type="text"
              inputMode="numeric"
              value={salarioDisplay}
              onChange={e => handleSalarioChange(e.target.value)}
              placeholder="0"
              style={S.bigInput}
            />
          </div>
          {sal > 0 ? (
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: "0.82em", color: "#8A8070", marginBottom: 4 }}>
                O app vai dividir automaticamente:
              </div>
              {CATS.map(c => (
                <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0D0D0D", border: "1px solid #161616", borderRadius: 12, padding: "12px 16px" }}>
                  <span style={{ color: "#A09880", fontSize: "0.92em", display: "inline-flex", alignItems: "center", gap: 6 }}><Emo e={c.emoji} size={16} color={c.color} /> {c.label}</span>
                  <span style={{ color: c.color, fontWeight: 700, fontSize: "0.95em" }}>
                    {fmtKz(sal * DEFAULT_PCT[c.id] / 100)}
                  </span>
                </div>
              ))}
              <div style={{ fontSize: "0.78em", color: "#9F9582", textAlign: "center", marginTop: 4 }}>
                Podes ajustar estas percentagens nas Definições
              </div>

              {/* Rendimento fixo ou variável */}
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: "0.82em", color: "#8A8070", marginBottom: 8 }}>O teu rendimento é sempre igual?</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setRendimentoVariavel(false)}
                    style={{ flex: 1, background: !rendimentoVariavel ? "#F59E0B15" : "#0A0A0A", border: `1px solid ${!rendimentoVariavel ? "#F59E0B" : "#222"}`, borderRadius: 12, padding: "12px", cursor: "pointer", fontFamily: "inherit", color: !rendimentoVariavel ? "#F59E0B" : "#8A8070", fontSize: "0.85em", fontWeight: 700 }}>
                    Fixo, é sempre igual
                  </button>
                  <button onClick={() => setRendimentoVariavel(true)}
                    style={{ flex: 1, background: rendimentoVariavel ? "#F59E0B15" : "#0A0A0A", border: `1px solid ${rendimentoVariavel ? "#F59E0B" : "#222"}`, borderRadius: 12, padding: "12px", cursor: "pointer", fontFamily: "inherit", color: rendimentoVariavel ? "#F59E0B" : "#8A8070", fontSize: "0.85em", fontWeight: 700 }}>
                    Varia todos os meses
                  </button>
                </div>
                {rendimentoVariavel && (
                  <div style={{ fontSize: "0.75em", color: "#8A8070", marginTop: 8, lineHeight: 1.5 }}>
                    Sempre que receberes, vamos perguntar-te quanto recebeste desta vez, para o teu número ficar certo.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{ marginTop: 24, fontSize: "0.88em", color: "#9F9582", textAlign: "center", lineHeight: 1.6 }}>
              A partir deste valor calculamos quanto podes gastar cada dia sem surpresas no fim do mês
            </div>
          )}
        </div>
      ),
    },
    // Passo 2 — datas
    {
      title: "Quando recebes o teu dinheiro?",
      subtitle: "Para calcularmos o teu dia a dia com exactidão",
      valid: datasValidas,
      body: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Toggle: começou agora? */}
          <button
            onClick={() => setSemEntradaInicial(v => !v)}
            style={{
              display: "flex", alignItems: "center", gap: 10, background: "#0A0A0A",
              border: `1px solid ${semEntradaInicial ? "#F59E0B" : "#222"}`, borderRadius: 12,
              padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", textAlign: "left",
            }}>
            <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${semEntradaInicial ? "#F59E0B" : "#444"}`, background: semEntradaInicial ? "#F59E0B" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {semEntradaInicial && <Icone nome="check" size={14} color="#000" sw={3} />}
            </div>
            <span style={{ fontSize: "0.85em", color: "#E8E0D0" }}>Comecei agora — ainda não recebi nenhum pagamento</span>
          </button>

          {!semEntradaInicial && (
            <div>
              <label style={S.label}>ÚLTIMO PAGAMENTO</label>
              <input type="date" value={dataRecebimento}
                onChange={e => setDataRecebimento(e.target.value)} style={S.dateInput} />
            </div>
          )}
          <div>
            <label style={S.label}>{semEntradaInicial ? "QUANDO RECEBES O PRIMEIRO PAGAMENTO" : "PRÓXIMO PAGAMENTO"}</label>
            <input type="date" value={proximoPagamento}
              onChange={e => setProximoPagamento(e.target.value)} style={S.dateInput} />
            {proximoPagamento && proximoPagamento <= todayStr() && (
              <div style={{ fontSize: "0.82em", color: "#EF4444", marginTop: 8 }}>
                <Icone nome="alert" size={15} style={{ marginRight: 6 }} />A data tem de ser no futuro
              </div>
            )}
            {datasValidas && (
              <div style={{ fontSize: "0.82em", color: "#22C55E", marginTop: 8 }}>
                <Icone nome="check" size={15} style={{ marginRight: 6 }} />{daysUntil(proximoPagamento)} dias até ao pagamento
              </div>
            )}
          </div>

          {semEntradaInicial && (
            <div style={{ background: "#141000", border: "1px solid #2A2010", borderRadius: 12, padding: "12px 14px", fontSize: "0.82em", color: "#C8C0B0", lineHeight: 1.55 }}>
              Como ainda não recebeste, vamos calcular o teu dia a dia a partir do teu primeiro pagamento. Até lá, o teu número será associado a essa data.
            </div>
          )}
        </div>
      ),
    },
  ];

  const cur = steps[step];

  return (
    <div style={S.setup}>
      <div style={S.setupCard}>
        <div style={{ ...S.logo, display: "flex", alignItems: "center", gap: 8 }}><Sol size={24} /> Klaco</div>

        {/* Dots de progresso — visíveis */}
        <div style={S.stepDots}>
          {steps.map((_, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{
                width: i === step ? 28 : 8, height: 8, borderRadius: 4,
                background: i < step ? "#F59E0B" : i === step ? "#F59E0B" : "#333",
                transition: "all 0.3s",
              }} />
            </div>
          ))}
          <div style={{ fontSize: "0.78em", color: "#9F9582", marginLeft: 6 }}>
            {step + 1} de {steps.length}
          </div>
        </div>

        <h2 style={S.setupTitle}>{cur.title}</h2>
        <p style={S.setupSub}>{cur.subtitle}</p>

        <div style={{ margin: "24px 0" }}>{cur.body}</div>

        {/* Botão inactivo explica o que falta */}
        {!cur.valid && step === 0 && nome.trim().length < 2 && (
          <div style={{ fontSize: "0.82em", color: "#9F9582", textAlign: "center", marginBottom: 10 }}>
            Escreve o teu nome para continuar
          </div>
        )}
        {!cur.valid && step === 1 && sal === 0 && (
          <div style={{ fontSize: "0.82em", color: "#9F9582", textAlign: "center", marginBottom: 10 }}>
            Escreve o teu rendimento para continuar
          </div>
        )}
        {!cur.valid && step === 2 && !datasValidas && (
          <div style={{ fontSize: "0.82em", color: "#9F9582", textAlign: "center", marginBottom: 10 }}>
            {!proximoPagamento ? "Indica a data do próximo pagamento" : "A data tem de ser no futuro"}
          </div>
        )}

        <div style={{ display: "flex", gap: 10 }}>
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} style={S.backBtnSetup}>← Voltar</button>
          )}
          <button
            disabled={!cur.valid}
            onClick={() => {
              if (step < steps.length - 1) setStep(step + 1);
              else {
                onComplete({ nome: nome.trim(), salario: sal, dataRecebimento, proximoPagamento, pct: { ...DEFAULT_PCT }, semEntradaInicial, rendimentoVariavel, periodoSalarioConfirmado: dataRecebimento, despesas: [] });
              }
            }}
            style={{ ...S.btn, opacity: cur.valid ? 1 : 0.35, flex: 1 }}
          >
            {step < steps.length - 1 ? "Continuar →" : "Ver quanto posso gastar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
// Valor do dia em destaque: inteiros grandes, decimais mais pequenos e "Kz" na cor da marca.
function ValorHero({ texto, corUnidade }) {
  const m = String(texto).match(/^(.*?)(,\d{2})\s*Kz$/);
  if (!m) return <span>{texto}</span>;
  return (
    <span>
      {m[1]}<span style={{ fontSize: "0.58em", opacity: 0.7 }}>{m[2]}</span>{" "}
      <span style={{ fontSize: "0.5em", color: corUnidade, fontWeight: 800 }}>Kz</span>
    </span>
  );
}

// Cartão "Pagar já": sempre visível no topo do Início durante o teste. Começa discreto e ganha
// urgência perto do fim (2 dias: mais forte; último dia: vermelho). Só apresentação.
function BannerPagarJa({ dias, onPagar }) {
  const ultimo = dias <= 1, perto = dias === 2;
  const rgb = ultimo ? "239,68,68" : "245,158,11";
  const cor = ultimo ? "#EF4444" : "#F59E0B";
  const titulo = ultimo ? "Hoje é o último dia" : perto ? "Teste termina em 2 dias" : "Paga já e poupa 50%";
  const sub = ultimo ? "Paga hoje e poupa 50%" : perto ? "Paga já e poupa 50%" : "Só até ao fim do teste";
  const r = 18, circ = 2 * Math.PI * r, frac = Math.max(0, Math.min(1, dias / TRIAL_DAYS));
  return (
    <div style={{ margin: "6px 16px 0", minHeight: 68, borderRadius: 18, display: "flex", alignItems: "center", gap: 12, padding: "10px 12px",
      background: `linear-gradient(120deg,rgba(${rgb},${perto || ultimo ? 0.28 : 0.20}),rgba(${rgb},0.07))`, border: `1px solid rgba(${rgb},${perto || ultimo ? 0.6 : 0.42})` }}>
      <div style={{ position: "relative", width: 46, height: 46, flexShrink: 0 }}>
        <svg width="46" height="46" viewBox="0 0 46 46" style={{ transform: "rotate(-90deg)" }}>
          <circle cx="23" cy="23" r={r} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="4" />
          <circle cx="23" cy="23" r={r} fill="none" stroke={cor} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${circ * frac} ${circ}`} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>
          <div style={{ fontSize: "1em", fontWeight: 800, color: "#F2EBDD" }}>{dias}</div>
          <div style={{ fontSize: "0.5em", fontWeight: 700, color: "#BDB3A0", marginTop: 1, letterSpacing: "0.04em" }}>{dias === 1 ? "DIA" : "DIAS"}</div>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.92em", fontWeight: 800, color: "#F2EBDD" }}>{titulo}</div>
        <div style={{ fontSize: "0.76em", color: "#CFC6B4", marginTop: 2 }}>{sub}</div>
      </div>
      <button onClick={onPagar}
        style={{ height: 38, padding: "0 16px", borderRadius: 19, background: cor, color: ultimo ? "#fff" : "#1A1203", border: "none", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
        Pagar já
      </button>
    </div>
  );
}

function DashboardScreen({ state, onAddExpense, onAddEntrada, onOpenCharts, onOpenGoals, onOpenConvite, notifNaoLidas = 0, onAbrirNotificacoes, bannerPagar, onConfirmarPagamento }) {
  const { proximoPagamento, pct } = state;
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showComoCalcula, setShowComoCalcula] = useState(false);

  // Todos os números vêm do motor financeiro (calcularFinancas): ver as regras junto da função.
  const fin = calcularFinancas(state);
  const diasRestantes = fin.dias;                     // dias de hoje até à véspera do pagamento (mínimo 1)
  const totalGasto = fin.totalGasto;
  const gastoDiario = fin.limiteDiario;               // só Necessidades + Qualidade de Vida
  const saldo = fin.saldoReal;                        // saldo real: as três categorias
  // Hero — vermelho SÓ quando o número é negativo (gastou-se mais do que havia para consumo).
  const heroPositive = gastoDiario >= 0;
  // "Comecei agora": à espera do primeiro pagamento (até ser confirmado).
  const aguardaPrimeiroPagamento = fin.aguardaPrimeiroPagamento;
  const diasAtePrimeiro = Math.max(0, fin.diasAteFim);
  const dataPrimeiroFmt = (() => {
    try {
      const d = new Date(proximoPagamento + "T00:00:00");
      return d.toLocaleDateString("pt-PT", { day: "numeric", month: "long" });
    } catch { return proximoPagamento; }
  })();

  return (
    <div style={S.screen}>
      {/* Header */}
      <div style={{ ...S.header, paddingBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sol size={28} />
          <div style={{ fontSize: "1.3em", fontWeight: 800, color: "#F59E0B", letterSpacing: "-0.01em" }}>Klaco</div>
        </div>
        {onAbrirNotificacoes && (
          <button onClick={onAbrirNotificacoes} aria-label="Notificações"
            style={{ position: "relative", background: "#101010", border: "1px solid #1E1E1E", borderRadius: "50%", width: 42, height: 42, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
            <Icone nome="bell" size={21} color="#E8E0D0" />
            {notifNaoLidas > 0 && (
              <span style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, background: "#EF4444", color: "#fff", fontSize: "0.62em", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>
                {notifNaoLidas > 9 ? "9+" : notifNaoLidas}
              </span>
            )}
          </button>
        )}
      </div>

      {bannerPagar}

      {/* Hero */}
      <div data-guia="limite-diario" style={{
        ...S.heroCard,
        background: heroPositive
          ? "linear-gradient(160deg,rgba(245,158,11,0.16),rgba(245,158,11,0.03) 60%)"
          : "linear-gradient(160deg,rgba(239,68,68,0.16),rgba(239,68,68,0.03) 60%)",
        borderColor: heroPositive ? "rgba(245,158,11,0.30)" : "rgba(239,68,68,0.35)",
      }}>
        {aguardaPrimeiroPagamento ? (
          <>
            <div style={{ ...S.heroLabel, color: "#F5C46B" }}>O TEU PRIMEIRO PAGAMENTO ESTÁ A CHEGAR</div>
            <div style={{ ...S.heroAmount, color: "#F2EBDD", fontSize: "2.2em" }}>Em breve</div>
            <div style={{ ...S.heroSub, color: "#BDB3A0", lineHeight: 1.5 }}>
              A partir de {dataPrimeiroFmt}, vais saber exactamente quanto podes gastar todos os dias.
            </div>
            <div style={S.heroDivider} />
            <div style={{ fontSize: "0.85em", color: "#BDB3A0", lineHeight: 1.5 }}>
              {fin.cicloTerminado
                ? "O dia do teu primeiro pagamento chegou. Confirma quando o receberes."
                : `Faltam ${diasAtePrimeiro} dia${diasAtePrimeiro !== 1 ? "s" : ""}. Até lá, podes ir conhecendo a Klaco.`}
            </div>
            {fin.cicloTerminado && onConfirmarPagamento && (
              <button onClick={onConfirmarPagamento} style={{ ...S.btn, marginTop: 14, padding: "13px" }}>Já recebi</button>
            )}
          </>
        ) : (
          <>
            <div style={{ ...S.heroLabel, color: heroPositive ? "#F5C46B" : "#F87171" }}>
              {gastoDiario >= 0 ? "PODES GASTAR HOJE" : "LIMITE DIÁRIO EXCEDIDO"}
            </div>
            <button onClick={() => setShowComoCalcula(true)} aria-label="Como calculamos o teu número"
              style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", padding: 0, display: "block", width: "100%", textAlign: "left" }}>
              <div style={{ ...S.heroAmount, color: heroPositive ? "#F2EBDD" : "#F87171", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0 12px" }}>
                <ValorHero texto={gastoDiario >= 0 ? fmtKz(gastoDiario) : `−${fmtKz(Math.abs(gastoDiario))}`} corUnidade={heroPositive ? "#F59E0B" : "#F87171"} />
                <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", border: "1.8px solid #F5C46B", color: "#F5C46B", font: "italic 700 15px Georgia, serif", flexShrink: 0 }}>i</span>
              </div>
            </button>
            <div style={{ ...S.heroSub, color: heroPositive ? "#BDB3A0" : "#F0A090" }}>
              {fin.cicloTerminado
                ? "À espera de confirmares o teu pagamento"
                : diasRestantes === 1
                ? (gastoDiario >= 0 ? "Hoje é o último dia antes do próximo pagamento" : "Gastaste mais do que tinhas para este período")
                : gastoDiario >= 0
                ? `${diasRestantes} dias até ao próximo pagamento`
                : `Precisas de compensar nos próximos ${diasRestantes} dias`}
            </div>
            {fin.cicloTerminado && onConfirmarPagamento && (
              <button onClick={onConfirmarPagamento}
                style={{ marginTop: 12, background: "transparent", border: "1px solid rgba(245,158,11,0.55)", borderRadius: 12, padding: "9px 14px", color: "#F5C46B", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
                Já recebi o meu pagamento
              </button>
            )}
            <div style={S.heroDivider} />
            <div style={S.heroRow}>
              <div>
                <div style={S.heroSmallLabel}>Sobra este mês</div>
                <div style={{ ...S.heroSmall, color: saldo >= 0 ? "#F2EBDD" : "#EF4444" }}>{fmtKz(saldo)}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={S.heroSmallLabel}>Já gastaste</div>
                <div style={{ ...S.heroSmall, color: "#F2EBDD" }}>{fmtKz(totalGasto)}</div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Categories */}
      <div style={{ ...S.sectionLabel, display: "flex", justifyContent: "space-between" }}><span>DISTRIBUIÇÃO</span><span>{CATS.map(c => pct[c.id]).join(" · ")}</span></div>
      <div style={S.categoryList}>
        {CATS.map(c => {
          const fc = fin.cats[c.id];
          const gasto = fc.gasto;
          const orc = fc.orcamento;                 // transportado + parte do salário e das entradas extra
          const totalUsado = gasto + fc.comprometido;   // reserva mensal + reforços dos objectivos
          const pctUsed = orc > 0 ? Math.min(100, (totalUsado / orc) * 100) : (totalUsado > 0 ? 100 : 0);
          const over = fc.disponivel < 0;
          const restante = fc.disponivel;
          // "Hoje" só existe nas categorias de consumo; o Investimento fica guardado.
          const hojeCat = fc.consumo ? fc.hoje : null;
          return (
            <div key={c.id} style={S.categoryCard}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: `${c.color}22`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Emo e={c.emoji} size={22} color={c.color} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={S.catName}>{c.label}</div>
                  {aguardaPrimeiroPagamento
                    ? <div style={{ fontSize: "0.8em", color: "#9F9582", fontWeight: 600, marginTop: 2 }}>Em breve saberás</div>
                    : over
                    ? <div style={{ ...S.overAlert, marginTop: 2, display: "flex", alignItems: "center", gap: 5 }}><Icone nome="alert" size={14} />Excedeste em {fmtKz(Math.abs(restante))}</div>
                    : <div style={{ fontSize: "0.8em", color: "#22C55E", fontWeight: 600, marginTop: 2 }}>{fmtKz(restante)} disponível</div>}
                </div>
                <div style={{ textAlign: "right" }}>
                  {aguardaPrimeiroPagamento ? (
                    <div style={{ color: "#9F9582", fontWeight: 700, fontSize: "0.85em" }}>em breve</div>
                  ) : (hojeCat !== null && hojeCat > 0) ? (
                    <>
                      <div style={{ fontSize: "0.66em", color: "#9F9582", fontWeight: 700, letterSpacing: "0.06em" }}>HOJE</div>
                      <div style={{ fontSize: "0.95em", fontWeight: 800, color: "#F2EBDD" }}>{fmtKz(hojeCat)}</div>
                    </>
                  ) : null}
                </div>
              </div>
              <div style={{ ...S.barBg, marginTop: 12 }}>
                <div style={{ ...S.barFill, width: `${aguardaPrimeiroPagamento ? 0 : pctUsed}%`, background: over ? "#EF4444" : c.color }} />
              </div>
              {!aguardaPrimeiroPagamento && (
                <div style={{ fontSize: "0.75em", color: "#9F9582", marginTop: 8 }}>
                  {fmtKz(gasto)}{fc.comprometido > 0 ? ` + ${fmtKz(fc.comprometido)} obj.` : ""} de {fmtKz(orc)} ({pct[c.id]}%)
                  {fc.transportado !== 0 && (
                    <div style={{ marginTop: 3 }}>
                      {fc.transportado > 0
                        ? `Inclui ${fmtKz(fc.transportado)} que sobrou do período anterior`
                        : `Já desconta ${fmtKz(Math.abs(fc.transportado))} em falta do período anterior`}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Botão fixo "Adicionar": abre a escolha entre gasto e entrada (como antes) */}
      {!showAddMenu && (
        <button onClick={() => setShowAddMenu(true)} aria-label="Adicionar"
          style={{ position: "fixed", right: "max(18px, calc(50% - 222px))", bottom: "calc(100px + env(safe-area-inset-bottom, 0px))", zIndex: 90, height: 54, padding: "0 22px 0 16px", borderRadius: 27, background: "#F59E0B", border: "none", color: "#1A1203", fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 8px 24px rgba(245,158,11,0.35)" }}>
          <Icone nome="plus" size={22} color="#1A1203" sw={2.4} /> Adicionar
        </button>
      )}
      {showAddMenu && (
        <div onClick={() => setShowAddMenu(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 150, display: "flex", alignItems: "flex-end", justifyContent: "center", animation: "slideUp 0.2s ease" }}>
          <div onClick={e => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1C1C1C", borderRadius: "24px 24px 0 0", padding: "20px 16px calc(24px + env(safe-area-inset-bottom, 0px))" }}>
            {[
              { ic: "cart", txt: "Novo registo (gasto ou investimento)", fn: onAddExpense },
              { ic: "arrowin", txt: "Adicionar uma entrada (salário extra, 13º, bónus)", fn: onAddEntrada },
            ].map(op => (
              <button key={op.ic} onClick={() => { setShowAddMenu(false); op.fn(); }}
                style={{ width: "100%", background: "#101010", border: "1px solid #1C1C1C", borderRadius: 14, padding: "14px 16px", marginBottom: 10, color: "#F2EBDD", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 12, textAlign: "left" }}>
                <span style={{ width: 36, height: 36, borderRadius: 11, background: "rgba(245,158,11,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icone nome={op.ic} size={20} color="#F59E0B" />
                </span>
                {op.txt}
              </button>
            ))}
            <button onClick={() => setShowAddMenu(false)}
              style={{ width: "100%", background: "transparent", border: "none", padding: "12px", color: "#BDB3A0", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Modal: como é calculado o número */}
      {showComoCalcula && (
        <div onClick={() => setShowComoCalcula(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 24, animation: "slideUp 0.2s ease" }}>
          <div onClick={e => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 420, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 20, padding: "26px 22px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <Sol size={28} />
              <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#F2EBDD", lineHeight: 1.25 }}>Como calculamos o teu número</div>
            </div>
            <p style={{ fontSize: "0.92em", color: "#C8C0B0", lineHeight: 1.65, marginBottom: 18 }}>
Pegamos no que tens para Necessidades e Qualidade de Vida, tiramos o que já gastaste, e dividimos pelos dias que faltam até ao próximo pagamento. O Investimento fica guardado: não entra neste número.
            </p>
            <p style={{ fontSize: "0.92em", color: "#F59E0B", fontWeight: 700, lineHeight: 1.55, marginBottom: 22 }}>
              Regista sempre gastos e entradas.<br />O número fica mais certo.
            </p>
            <button onClick={() => setShowComoCalcula(false)} style={S.btn}>Percebi</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── SETTINGS (edit salário, datas, percentagens) ──────────────────────────────
function EtiquetasScreen({ etiquetasCustom = {}, onDelete, onBack }) {
  const temAlguma = Object.values(etiquetasCustom).some(arr => (arr || []).length > 0);
  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>As minhas etiquetas</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        <p style={{ fontSize: "0.85em", color: "#8A8070", lineHeight: 1.6, marginBottom: 20 }}>
          Estas são as descrições que guardaste. Aparecem como sugestão quando lanças uma despesa, para não teres de escrever sempre o mesmo.
        </p>
        {!temAlguma && (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#9F9582" }}>
            <div style={{ marginBottom: 12 }}><Icone nome="tag" size={44} color="#9F9582" /></div>
            <div style={{ fontSize: "0.9em", lineHeight: 1.6 }}>
              Ainda não guardaste nenhuma etiqueta.<br />
              Quando lançares uma despesa com um nome novo, podes guardá-lo aqui.
            </div>
          </div>
        )}
        {CATS.map(cat => {
          const lista = etiquetasCustom[cat.id] || [];
          if (lista.length === 0) return null;
          return (
            <div key={cat.id} style={{ marginBottom: 24 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <Emo e={cat.emoji} size={20} color={cat.color || "#F59E0B"} />
                <span style={{ fontSize: "0.8em", fontWeight: 700, color: cat.color, letterSpacing: "0.04em" }}>{cat.label.toUpperCase()}</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {lista.map((nome, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, background: "#0F0F0F", border: "1px solid #1E1E1E", borderRadius: 20, padding: "8px 12px 8px 14px" }}>
                    <span style={{ fontSize: "0.85em", color: "#DDD" }}>{nome}</span>
                    <button onClick={() => onDelete(cat.id, nome)}
                      style={{ background: "transparent", border: "none", color: "#8A8070", cursor: "pointer", fontFamily: "inherit", fontSize: "1em", padding: 0, lineHeight: 1 }}><Icone nome="x" size={20} /></button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Linha de contacto reutilizada na secção «Suporte e dúvidas».
function LinhaContacto({ icone, titulo, endereco, href, externo }) {
  return (
    <a href={href} {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      style={{ display: "flex", alignItems: "center", gap: 14, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 14, padding: "14px 16px", marginBottom: 10, textDecoration: "none" }}>
      <Icone nome={icone} size={24} color="#F59E0B" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.82em", color: "#A09880", lineHeight: 1.4 }}>{titulo}</div>
        <div style={{ fontSize: "0.92em", color: "#F59E0B", fontWeight: 700, marginTop: 3, wordBreak: "break-all" }}>{endereco}</div>
      </div>
    </a>
  );
}

function SuporteModal({ onFechar }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 200, animation: "slideUp 0.25s ease" }}>
      <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "28px 20px 36px", maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#E8E0D0", marginBottom: 6 }}>Suporte e dúvidas</div>
        <p style={{ color: "#8A8070", fontSize: "0.85em", lineHeight: 1.5, marginBottom: 18 }}>Escolhe o contacto certo para o que precisas.</p>
        <LinhaContacto icone="list" titulo="Pagamentos e faturas" endereco={CONTACTOS.invoice} href={`mailto:${CONTACTOS.invoice}`} />
        <LinhaContacto icone="bulb" titulo="Sugestões, elogios, pedidos de informação e assuntos comerciais" endereco={CONTACTOS.comercial} href={`mailto:${CONTACTOS.comercial}`} />
        <LinhaContacto icone="wrench" titulo="Problemas técnicos, bugs e dificuldades de utilização" endereco={CONTACTOS.suporte} href={`mailto:${CONTACTOS.suporte}`} />
        <LinhaContacto icone="chat" titulo="WhatsApp" endereco={CONTACTOS.whatsappTexto} href={`https://wa.me/${CONTACTOS.whatsapp}`} externo />
        <button onClick={onFechar}
          style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "14px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.92em", cursor: "pointer", fontFamily: "inherit", marginTop: 6 }}>
          Fechar
        </button>
      </div>
    </div>
  );
}

// Ícone e rótulo por tipo de notificação. Só rotula o que é inequívoco (aprovado, rejeitado, lembrete);
// os restantes tipos aparecem tal como vêm do servidor, sem adivinhar distinções.
function infoTipoNotif(tipo) {
  const t = String(tipo || "").toLowerCase();
  const legivel = t ? t.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()) : "Notificação";
  // Tipos do motor de notificações: sistema, trial, subscricao, pagamento, lembrete, financeiro, objectivo, convite, novidade.
  const TIPOS = {
    sistema: { icone: "wrench", cor: "#A09880", rotulo: "Sistema" },
    trial: { icone: "hourglass", cor: "#F59E0B", rotulo: "Teste grátis" },
    subscricao: { icone: "card", cor: "#22C55E", rotulo: "Subscrição" },
    pagamento: { icone: "card", cor: "#F59E0B", rotulo: "Pagamento" },
    lembrete: { icone: "bell", cor: "#F59E0B", rotulo: "Lembrete" },
    financeiro: { icone: "chart", cor: "#F59E0B", rotulo: "Financeiro" },
    objectivo: { icone: "target", cor: "#22C55E", rotulo: "Objectivo" },
    convite: { icone: "gift", cor: "#22C55E", rotulo: "Convite" },
    novidade: { icone: "bulb", cor: "#3B82F6", rotulo: "Novidade" },
  };
  if (TIPOS[t]) return TIPOS[t];
  if (t.includes("aprov")) return { icone: "checkCircle", cor: "#22C55E", rotulo: "Pagamento aprovado" };
  if (t.includes("rejeit")) return { icone: "xCircle", cor: "#EF4444", rotulo: "Pagamento rejeitado" };
  if (t.includes("lembrete")) return { icone: "bell", cor: "#F59E0B", rotulo: "Lembrete diário" };
  if (t.includes("trial") || t.includes("teste") || t.includes("subscri") || t.includes("expir")) return { icone: "hourglass", cor: "#F59E0B", rotulo: legivel };
  return { icone: "bell", cor: "#F59E0B", rotulo: legivel };
}

// Lembrete mensal de convites: título e mensagem oficiais e, ao tocar, abre directamente o WhatsApp com o link do utilizador.
const NOTIF_CONVITE = { titulo: "Convida amigos e ganha 1 mês grátis", mensagem: "Convida os teus amigos e se alguém pagar a KLACO usando o teu link, ganhas 1 mês grátis." };
const ehLembreteConvite = (n) => !!n && String(n.tipo || "").toLowerCase() === "convite" && /convid/i.test(String(n.titulo || n.title || ""));
function NotificacoesModal({ itens, onFechar, onMarcarLidas, onConvidar }) {
  const naoLidas = itens.filter(n => n.lida !== true);
  const fmt = (n) => {
    const ms = dataNotif(n);
    if (!ms) return "";
    return new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO_ANGOLA, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
  };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 200, animation: "slideUp 0.25s ease" }}>
      <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "24px 20px 32px", maxHeight: "85vh", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#E8E0D0" }}>Notificações</div>
          <button onClick={onFechar} aria-label="Fechar"
            style={{ background: "transparent", border: "none", color: "#8A8070", fontSize: "1.3em", cursor: "pointer", fontFamily: "inherit", lineHeight: 1 }}><Icone nome="x" size={20} /></button>
        </div>
        {naoLidas.length > 0 && (
          <button onClick={() => onMarcarLidas(naoLidas.map(n => n.id))}
            style={{ alignSelf: "flex-start", background: "transparent", border: "none", color: "#F59E0B", fontSize: "0.82em", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginBottom: 12, padding: 0 }}>
            Marcar todas como lidas
          </button>
        )}
        <div style={{ overflowY: "auto", flex: 1 }}>
          {itens.length === 0 ? (
            <div style={{ textAlign: "center", color: "#9F9582", fontSize: "0.9em", padding: "36px 0" }}>Ainda não tens notificações.</div>
          ) : itens.map(n => {
            const { icone, cor, rotulo } = infoTipoNotif(n.tipo);
            const lida = n.lida === true;
            return (
              <button key={n.id} onClick={() => { if (!lida) onMarcarLidas([n.id]); if (ehLembreteConvite(n) && onConvidar) onConvidar(); }}
                style={{ width: "100%", textAlign: "left", display: "flex", gap: 12, background: lida ? "transparent" : "#141000", border: `1px solid ${lida ? "#161616" : "#2A2000"}`, borderRadius: 14, padding: "12px 14px", marginBottom: 8, cursor: (lida && !ehLembreteConvite(n)) ? "default" : "pointer", fontFamily: "inherit" }}>
                <Icone nome={icone} size={24} color={cor} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "#E8E0D0", fontWeight: lida ? 600 : 800, fontSize: "0.9em" }}>{ehLembreteConvite(n) ? NOTIF_CONVITE.titulo : (n.titulo || n.title || rotulo)}</span>
                    {!lida && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#F59E0B", flexShrink: 0 }} />}
                  </div>
                  {(ehLembreteConvite(n) || n.mensagem || n.message) && <div style={{ color: "#A09880", fontSize: "0.82em", lineHeight: 1.5, marginTop: 3 }}>{ehLembreteConvite(n) ? NOTIF_CONVITE.mensagem : (n.mensagem || n.message)}</div>}
                  <div style={{ color: "#9F9582", fontSize: "0.72em", marginTop: 6 }}>{rotulo}{fmt(n) ? ` · ${fmt(n)}` : ""}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Linha das Definições: ícone, título, subtítulo e seta (ou interruptor).
function LinhaConfig({ icone, titulo, sub, onClick, tipo = "seta", ativo, onToggle, ultimo }) {
  const perigo = tipo === "perigo";
  const miolo = (
    <>
      <div style={{ width: 36, height: 36, borderRadius: 11, background: perigo ? "rgba(239,68,68,0.12)" : "rgba(245,158,11,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icone nome={icone} size={20} color={perigo ? "#EF4444" : "#F59E0B"} />
      </div>
      <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
        <div style={{ fontSize: "0.95em", fontWeight: 700, color: perigo ? "#EF4444" : "#F2EBDD" }}>{titulo}</div>
        {sub && <div style={{ fontSize: "0.78em", color: "#BDB3A0", marginTop: 2, lineHeight: 1.35 }}>{sub}</div>}
      </div>
    </>
  );
  const base = { display: "flex", alignItems: "center", gap: 13, padding: "13px 14px", borderBottom: ultimo ? "none" : "1px solid #1A1A1A" };
  if (tipo === "toggle") {
    return (
      <div style={base}>
        {miolo}
        <button onClick={onToggle} aria-pressed={!!ativo} aria-label={titulo}
          style={{ width: 46, height: 28, borderRadius: 14, background: ativo ? "#F59E0B" : "#2A2A2A", position: "relative", cursor: "pointer", flexShrink: 0, border: "none", transition: "background 0.2s", padding: 0 }}>
          <div style={{ position: "absolute", top: 3, left: ativo ? 21 : 3, width: 22, height: 22, borderRadius: "50%", background: ativo ? "#1A1203" : "#8A8070", transition: "left 0.2s" }} />
        </button>
      </div>
    );
  }
  return (
    <button onClick={onClick} style={{ ...base, width: "100%", background: "transparent", border: "none", borderBottom: base.borderBottom, cursor: "pointer", fontFamily: "inherit", fontSize: "inherit" }}>
      {miolo}
      {!perigo && <Icone nome="chev" size={18} color="#8A8070" sw={2} />}
    </button>
  );
}
function GrupoConfig({ titulo, children }) {
  return (
    <>
      {titulo && <div style={{ fontSize: "0.72em", fontWeight: 700, letterSpacing: "0.09em", color: "#9F9582", margin: "20px 4px 8px" }}>{titulo}</div>}
      <div style={{ background: "#101010", border: "1px solid #1C1C1C", borderRadius: 18, overflow: "hidden", marginTop: titulo ? 0 : 20 }}>{children}</div>
    </>
  );
}

// ── NOTIFICAÇÕES PUSH (secção das Definições) ────────────────────────────────
// ctx: { uid, sessao() → { uid, sessao }, mesma(uid, sessao) → bool }: cada operação guarda o utilizador e a sessão com
// que começou e só actua se continuarem a ser os mesmos (respostas atrasadas nunca afectam outra conta).
// ── Notificações: uma só opção «Activar notificações» (telemóvel + e-mail) ────────────────────────────
// A fonte é o servidor: klaco_notificacoes_consultar_preferencias() e klaco_notificacoes_guardar_opcoes(). Nada se grava em
// perfis.dados. O consentimento por canal (e-mail, telemóvel) é sempre explícito e contextual: pede-se ao ligar um interruptor,
// nunca se concede sozinho, e quando não há novo consentimento envia-se p_consentimentos: {}.
// Contrato de klaco_notificacoes_consultar_preferencias(): «preferencias» é uma LISTA com um objecto por canal (canal: "email" | "web_push"),
// cada um com disponivel, activo, subscricoes, pagamentos, convites, lembretes, alertas_financeiros, objectivos, novidades, consentimento_em,
// consentimento_versao, consentimento_versao_activa, consentimento_publicado_em e consentimento_valido. A validade do consentimento é a
// que o servidor indica (consentimento_valido), nunca uma comparação de versões feita aqui.
const NOTIF_CANAIS = ["email", "web_push"];
const NOTIF_CATEGORIAS_DIARIAS = ["subscricoes", "pagamentos", "convites", "lembretes", "alertas_financeiros", "objectivos"];
function notifInfoCanal(lista, nome) {
  const c = Array.isArray(lista) ? objetoOuNulo(lista.find(x => x && x.canal === nome)) : null;
  if (!c) return { existe: false, disponivel: false, versao: null, valido: false, diarias: false, novidades: false };
  const versao = (typeof c.consentimento_versao_activa === "string" || typeof c.consentimento_versao_activa === "number") && String(c.consentimento_versao_activa) !== "" ? String(c.consentimento_versao_activa) : null;
  const valido = c.consentimento_valido === true;
  const activo = c.activo === true;
  return { existe: true, disponivel: c.disponivel === true, activo, versao, valido,
    diarias: activo && valido && NOTIF_CATEGORIAS_DIARIAS.some(k => c[k] === true),
    novidades: activo && valido && c.novidades === true };
}
function notifNormalizar(d) {
  if (!d || typeof d !== "object" || typeof d.notificacoes_diarias !== "boolean" || typeof d.novidades_promocoes !== "boolean" || !Array.isArray(d.preferencias)) return null; // resposta incompleta ≠ «sem preferências»
  // notificacoes_sincronizadas:false é um estado inicial legítimo (todos os utilizadores existentes): não bloqueia nada.
  return { diarias: d.notificacoes_diarias, novidades: d.novidades_promocoes, emailVerificado: d.email_verificado === true,
    canais: { email: notifInfoCanal(d.preferencias, "email"), web_push: notifInfoCanal(d.preferencias, "web_push") } };
}
// Gravação: sucesso só com ok:true e codigo "opcoes_guardadas" (wpRpc já exige ok:true e valida a identidade).
async function notifGuardar(uid, diarias, novidades, consentimentos) {
  const r = await wpRpc("klaco_notificacoes_guardar_opcoes", { p_diarias: !!diarias, p_novidades: !!novidades, p_consentimentos: consentimentos && typeof consentimentos === "object" ? consentimentos : {} }, uid);
  if (r.ok && r.dados && r.dados.codigo === "opcoes_guardadas") return { ok: true };
  return { ok: false, rede: !!r.rede };
}
function NotificacoesPushSecao({ ctx, onDisponivel, onGuia }) {
  const [fase, setFase] = useState("a_carregar");      // telemóvel: a_carregar | ok | erro
  const [estado, setEstado] = useState(null);          // resposta de klaco_web_push_consultar_estado
  const [prefs, setPrefs] = useState(null);            // preferências normalizadas (null = não foi possível ler)
  const [prefsFase, setPrefsFase] = useState("a_carregar"); // a_carregar | ok | erro
  const [local, setLocal] = useState({ sub: false, dispositivoId: null, pendente: false, indef: false }); // subscrição deste navegador que pertence a esta conta
  const [permissao, setPermissao] = useState(wpSuportado() ? Notification.permission : "unsupported");
  const [ocupado, setOcupado] = useState(null);
  const [msg, setMsg] = useState(null);
  const [dialogo, setDialogo] = useState(null);         // { tipo: "dispositivo" | "global" | "este" | "canais", ... }
  // Ciclo de vida compatível com React.StrictMode: o efeito repõe true na montagem e põe false na limpeza.
  const vivo = useRef(true);
  const geracao = useRef(0);       // só a última leitura (desta montagem e sessão) altera o estado
  const bloq = useRef(false);      // bloqueio síncrono: sem duplos cliques nem operações simultâneas
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const suportado = wpSuportado();
  const chave = wpVapid();
  const bytesChave = (() => { try { return chave ? wpChaveParaBytes(chave) : null; } catch (e) { return null; } })();

  const carregar = async () => {
    const { uid, sessao } = ctx.sessao();
    if (!uid) return;
    const ger = ++geracao.current;
    const epoca = wpEpoca;
    const vale = () => vivo.current && ger === geracao.current && ctx.mesma(uid, sessao) && epoca === wpEpoca;
    const [e, pr] = await Promise.all([
      wpRpc("klaco_web_push_consultar_estado", {}, uid),
      wpRpc("klaco_notificacoes_consultar_preferencias", {}, uid),
    ]);
    if (!vale()) return;
    // Uma consulta falhada ou incompleta NÃO é «sem consentimento»: as preferências ficam por ler e nada se grava.
    const np = pr.ok ? notifNormalizar(pr.dados) : null;
    setPrefs(np); setPrefsFase(np ? "ok" : "erro");
    if (!e.ok) { setFase("erro"); return; }
    let rec;
    try { rec = await wpReconciliar(uid, e.dados, bytesChave); } catch (er) { rec = { meu: false, indef: true, dispositivoId: null, pendente: false }; }
    if (!vale()) return;
    setEstado(e.dados);
    setLocal({ sub: !!rec.meu, dispositivoId: rec.dispositivoId, pendente: !!rec.pendente, indef: !!rec.indef });
    setPermissao(suportado ? Notification.permission : "unsupported");
    setFase("ok");
    if (onDisponivel) onDisponivel(e.dados.disponivel === true);
  };
  const recarregar = () => { setFase("a_carregar"); setPrefsFase("a_carregar"); carregar(); };
  useEffect(() => { carregar(); return () => { geracao.current++; }; /* eslint-disable-next-line */ }, [ctx.uid]);

  const disponivel = !!(estado && estado.disponivel === true);
  const dispositivos = Array.isArray(estado && estado.dispositivos) ? estado.dispositivos : [];
  const activos = dispositivos.filter(d => d && d.activo !== false);
  const prefsLidas = prefsFase === "ok" && !!prefs;
  const pronto = prefsLidas;                                              // os interruptores só dependem de uma consulta válida
  const versaoWp = prefs ? prefs.canais.web_push.versao : null;           // sempre consentimento_versao_activa do próprio canal
  const versaoEmail = prefs && prefs.canais.email.versao;
  const esteActivo = !!(local.sub && local.dispositivoId != null && activos.some(d => wpMesmoId(wpIdDispositivo(d), local.dispositivoId)));
  const max = Number(estado && estado.max_dispositivos) || null;
  const total = Number(estado && estado.total_dispositivos_activos);
  const noLimite = !!(max && Number.isFinite(total) && total >= max && !esteActivo && !local.sub);
  // Bloqueio síncrono por referência (setOcupado só serve para mostrar o estado).
  const pode = (op, fn) => async (...a) => {
    if (bloq.current) return;
    bloq.current = true; setMsg(null); setOcupado(op);
    try { return await fn(...a); } finally { bloq.current = false; if (vivo.current) setOcupado(null); }
  };
  const ultimaMsg = useRef(null);
  const aviso = (m) => { ultimaMsg.current = m; if (vivo.current) setMsg(m); };

  // Activar neste dispositivo. A permissão do navegador pede-se aqui, dentro de um toque do utilizador. As opções e o consentimento
  // gravam-se numa só chamada (klaco_notificacoes_guardar_opcoes) com a versão activa lida das preferências.
  const activar = pode("activar", async ({ diarias, novidades, consentimentos }) => {
    const { uid, sessao } = ctx.sessao();
    if (!uid) return;
    setDialogo(null);
    const epoca = wpEpoca;
    const valida = () => ctx.mesma(uid, sessao) && epoca === wpEpoca;   // a sessão é a mesma que iniciou a operação
    try {
      if (!suportado) return aviso({ tipo: "erro", texto: "Este navegador não permite notificações no telemóvel." });
      if (!bytesChave) return aviso({ tipo: "erro", texto: "As notificações no telemóvel não estão disponíveis neste momento." });
      if (!versaoWp) return aviso({ tipo: "erro", texto: "Não foi possível confirmar o consentimento. Tenta de novo." });
      if (!prefsLidas) return aviso({ tipo: "erro", texto: "Não foi possível ler as tuas preferências de notificações. Tenta de novo." });
      let perm = Notification.permission;
      if (perm === "default") { try { perm = await Notification.requestPermission(); } catch (e) { perm = "denied"; } }
      if (vivo.current) setPermissao(perm);
      if (!valida()) return;
      if (perm !== "granted") return aviso({ tipo: "erro", texto: "Sem permissão do navegador não podemos enviar notificações. Podes permitir nas definições do site." });
      const resultado = await wpSerie(async () => {
        if (!valida()) return { fim: true };
        // 1. Estado real deste navegador (nunca se assume).
        let c = await wpSubscricaoLocal();
        if (c.estado === "indisponivel" || !c.reg) return { erro: "Não foi possível preparar as notificações neste navegador." };
        let dono = wpLerDono();
        let sub = null;
        if (c.estado === "existe") {
          const nossa = !!(dono && dono.uid === uid && dono.endpoint === c.sub.endpoint && wpChaveCompativel(c.sub, bytesChave));
          if (nossa) sub = c.sub;                                       // só se reutiliza a subscrição com dono conhecido (esta conta)
          else {                                                        // sem dono, de outra conta ou com outra chave: cancela-se ANTES de criar outra
            if (dono && dono.uid !== uid && dono.dispositivoId != null) wpPendAdd(dono.uid, dono.dispositivoId);
            if (dono && dono.uid === uid && dono.dispositivoId != null) wpPendAdd(uid, dono.dispositivoId);
            const x = await wpCancelarSemSerie(null, c.sub.endpoint);
            if (!x.ok) return { erro: "Não foi possível preparar as notificações neste navegador. Tenta de novo." };
            dono = null;
          }
        } else if (dono) {                                              // ausente confirmado: metadados órfãos
          if (dono.dispositivoId != null) wpPendAdd(dono.uid, dono.dispositivoId);
          wpLimparDono(); dono = null;
        }
        // 2. Criar a subscrição (se não houver uma nossa).
        let criada = false;
        if (!sub) {
          try { sub = await c.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesChave }); criada = true; }
          catch (e) { return { erro: "Não foi possível activar as notificações neste navegador." }; }
        }
        const descartar = async () => { await wpCancelarSemSerie(null, sub.endpoint); };   // cancela (e confirma) a subscrição criada/pendente; só apaga metadados dela
        if (!valida()) { if (criada) await descartar(); return { fim: true }; }
        const j = sub.toJSON(); const keys = (j && j.keys) || {};
        // Metadados gravados ANTES do registo: se o resultado ficar incerto, a mesma subscrição é reutilizada (idempotente).
        const idAnterior = dono && dono.endpoint === sub.endpoint ? dono.dispositivoId : null;
        if (!wpGravarDono({ uid, endpoint: sub.endpoint, dispositivoId: idAnterior, pendente: idAnterior == null })) { if (criada) await sub.unsubscribe().catch(() => {}); return { erro: "Não foi possível guardar os dados deste dispositivo. Tenta de novo." }; }
        // 3. Opções e consentimento explícito (uma só chamada). Só vale com ok:true e codigo "opcoes_guardadas".
        const g = await notifGuardar(uid, diarias, novidades, consentimentos);
        if (!g.ok) { if (criada) await descartar(); return g.rede ? { erro: "Não foi possível guardar a tua autorização. Verifica a ligação e tenta de novo." } : { erro: "Não foi possível guardar a tua autorização. Tenta de novo." }; }
        if (!valida()) { if (criada) await descartar(); return { fim: true }; }
        // 4. Registo do dispositivo no servidor.
        const r = await wpRpc("klaco_web_push_registar_dispositivo", { p_endpoint: sub.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth }, uid);
        if (r.ok && r.dados.dispositivo_id != null) {
          wpGravarDono({ uid, endpoint: sub.endpoint, dispositivoId: r.dados.dispositivo_id });
          if (!valida()) {                                              // registo confirmado mas a activação não pode concluir-se: compensa enquanto a sessão existe
            const dd = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: r.dados.dispositivo_id }, uid);
            if (!dd.ok) wpPendAdd(uid, r.dados.dispositivo_id);
            await wpCancelarSemSerie(d => !!d && d.uid === uid && d.endpoint === sub.endpoint, sub.endpoint);
            return { fim: true };
          }
          return { ok: true };
        }
        if (r.rede || (r.ok && r.dados.dispositivo_id == null)) {      // resultado incerto: mantém-se a subscrição e os metadados para repetir a mesma operação
          return { erro: "Não conseguimos confirmar o registo deste dispositivo. Verifica a ligação e tenta de novo: não será registado duas vezes." };
        }
        await descartar();                                              // recusa definitiva
        const lim = r.codigo && /limite/i.test(String(r.codigo));
        return { erro: lim ? "Atingiste o número máximo de dispositivos. Contacta o suporte para gerir os dispositivos." : "Não foi possível registar este dispositivo. Tenta de novo." };
      }, { estrito: true });
      if (resultado && resultado.ocupadoOutroSeparador) return aviso({ tipo: "erro", texto: "Há outra operação de notificações em curso noutro separador. Aguarda um momento e tenta de novo." });
      if (!resultado || resultado.fim || !valida()) return;
      if (resultado.erro) return aviso({ tipo: "erro", texto: resultado.erro });
      aviso({ tipo: "ok", texto: "Notificações activadas neste telemóvel." });
      if (vivo.current) await carregar();
      return true;
    } catch (e) {
      if (valida()) aviso({ tipo: "erro", texto: "Não foi possível activar as notificações. Tenta de novo." });
    }
  });

  // Grava as opções (e, se houver, consentimento por canal que não exija o navegador). Sucesso só com «opcoes_guardadas».
  // Depois de gravar — com sucesso ou erro — volta a consultar as preferências.
  const guardarOpcoes = pode("opcoes", async (diarias, novidades, consentimentos) => {
    const { uid, sessao } = ctx.sessao();
    if (!uid) return;
    setDialogo(null);
    const r = await notifGuardar(uid, diarias, novidades, consentimentos);
    if (!vivo.current || !ctx.mesma(uid, sessao)) return;
    aviso(r.ok ? { tipo: "ok", texto: "Escolha guardada." } : { tipo: "erro", texto: r.rede ? "Sem ligação ao servidor. A tua escolha não foi guardada. Tenta de novo." : "Não foi possível guardar a tua escolha. Tenta de novo." });
    await carregar();
  });

  // Consentimento a enviar para um canal: o que já era válido mantém-se; só se acrescenta o que o utilizador autoriza agora.
  const consentimentoCanal = (canal, versao, diariasAgora, novidadesAgora) => {
    const ant = prefs.canais[canal];
    return { versao, diarias: !!(diariasAgora || ant.diarias), novidades: !!(novidadesAgora || ant.novidades) };
  };
  const iosPorInstalar = wpEIos() && !wpInstalada();
  const podeActivar = fase === "ok" && disponivel && suportado && !!chave && !iosPorInstalar;
  // Activação unificada: uma só acção activa os dois canais (telemóvel e e-mail). Cada canal só conta como activo quando o servidor o confirma
  // (opcoes_guardadas + registo do dispositivo); se um falhar, diz-se qual e o outro mantém-se. A permissão do navegador pede-se neste toque.
  const tudo = useRef(false);
  const [aActivar, setAActivar] = useState(false);
  const emailPossivel = !!(prefs && prefs.emailVerificado && versaoEmail && prefs.canais.email.disponivel);
  const wpPossivel = !!(podeActivar && prefs && prefs.canais.web_push.disponivel && versaoWp && !noLimite && permissao !== "denied");
  const motivoWp = !disponivel ? "não está disponível neste momento" : !suportado ? "este navegador não permite" : iosPorInstalar ? "no iPhone, adiciona primeiro a Klaco ao ecrã principal" : permissao === "denied" ? "está bloqueado nas definições do navegador" : noLimite ? "atingiste o número máximo de dispositivos" : "não está disponível neste momento";
  const motivoEmail = prefs && !prefs.emailVerificado ? "o teu e-mail ainda não está verificado" : "não está disponível neste momento";
  const emailActivo = !!(prefs && prefs.canais.email.diarias);
  const wpActivo = !!(prefs && prefs.canais.web_push.diarias && activos.length > 0);
  const ligado = !!(prefs && prefs.diarias && (emailActivo || wpActivo));
  const faltaCanal = ligado && ((!wpActivo && wpPossivel) || (!emailActivo && emailPossivel));
  const activarTudo = async () => {
    if (tudo.current || bloq.current || !prefsLidas) return;
    tudo.current = true; setAActivar(true); setMsg(null);
    const { uid, sessao } = ctx.sessao();
    try {
      if (!uid) return;
      if (!emailPossivel && !wpPossivel) return aviso({ tipo: "erro", texto: `Não foi possível activar as notificações. Telemóvel: ${motivoWp}. E-mail: ${motivoEmail}.` });
      const diarias = true, novidades = prefs.novidades;
      const cons = {};
      if (emailPossivel) cons.email = consentimentoCanal("email", versaoEmail, true, false);
      if (wpPossivel) cons.web_push = consentimentoCanal("web_push", versaoWp, true, false);
      let wpFeito = false, emailFeito = false, wpTexto = null;
      if (wpPossivel) {
        wpFeito = (await activar({ diarias, novidades, consentimentos: cons })) === true;
        if (wpFeito) emailFeito = !!cons.email;
        else wpTexto = ultimaMsg.current && ultimaMsg.current.texto ? ultimaMsg.current.texto : "não foi possível activar.";
      }
      if (!vivo.current || !ctx.mesma(uid, sessao)) return;
      if (!wpFeito && emailPossivel) { const r = await notifGuardar(uid, diarias, novidades, { email: cons.email }); emailFeito = r.ok; }
      if (!vivo.current || !ctx.mesma(uid, sessao)) return;
      if (wpFeito && emailFeito) aviso({ tipo: "ok", texto: "Notificações activadas no telemóvel e por e-mail." });
      else if (wpFeito) aviso({ tipo: "erro", texto: `Activadas no telemóvel. E-mail: ${motivoEmail}.` });
      else if (emailFeito) aviso({ tipo: "erro", texto: `Activadas por e-mail. Telemóvel: ${wpTexto || motivoWp + "."}` });
      else aviso({ tipo: "erro", texto: "Não foi possível activar as notificações. Tenta de novo." });
      await carregar();
    } finally { tudo.current = false; if (vivo.current) setAActivar(false); }
  };
  // Um só interruptor: ligar activa os dois canais; desligar grava logo (as notificações dentro da Klaco continuam).
  const alternarTudo = () => {
    if (bloq.current || tudo.current || !pronto) return;
    if (ligado) return guardarOpcoes(false, false, {});
    return activarTudo();
  };

  // Desactivar um dispositivo (este ou outro). Só mexe na subscrição local se o servidor confirmar e se a subscrição
  // local for a do dispositivo desactivado.
  const desactivar = pode("dispositivo", async (d) => {
    const { uid, sessao } = ctx.sessao();
    if (!uid) return;
    setDialogo(null);
    const epoca = wpEpoca;
    const valida = () => ctx.mesma(uid, sessao) && epoca === wpEpoca;
    const id = d ? wpIdDispositivo(d) : local.dispositivoId;
    const res = await wpSerie(async () => {
      if (!valida()) return { fim: true };
      if (id != null) {
        const r = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: id }, uid);
        if (!r.ok) return { erro: "Não foi possível desactivar o dispositivo. Tenta de novo." };
      }
      const dono = wpLerDono();
      const eEste = dono && dono.uid === uid && (id == null ? !d : wpMesmoId(dono.dispositivoId, id));
      if (eEste) {
        const x = await wpCancelarSemSerie(dd => !!dd && dd.uid === uid, dono.endpoint);
        if (!x.ok) return { erro: "O dispositivo foi desactivado, mas não foi possível cancelar a subscrição deste navegador. Tenta de novo." };
      }
      return { ok: true };
    });
    if (!res || res.fim || !valida()) return;
    if (res.erro) { aviso({ tipo: "erro", texto: res.erro }); if (vivo.current) await carregar(); return; }
    aviso({ tipo: "ok", texto: "Dispositivo desactivado." });
    if (vivo.current) await carregar();
  });
    // Desactivar o telemóvel em todos os dispositivos: desactiva cada dispositivo activo (RPC existente) e cancela a subscrição deste
  // navegador. As opções e os consentimentos mantêm-se; os interruptores não mudam.
  const desactivarTodos = pode("global", async () => {
    const { uid, sessao } = ctx.sessao();
    if (!uid) return;
    setDialogo(null);
    const epoca = wpEpoca;
    const valida = () => ctx.mesma(uid, sessao) && epoca === wpEpoca;
    const res = await wpSerie(async () => {
      let falhou = false;
      for (const d of activos) {
        if (!valida()) return { fim: true };
        const id = wpIdDispositivo(d);
        if (id == null) continue;
        const r = await wpRpc("klaco_web_push_desactivar_dispositivo", { p_dispositivo_id: id }, uid);
        if (!r.ok) falhou = true;
      }
      if (falhou) return { erro: "Nem todos os dispositivos foram desactivados. Tenta de novo." };
      const dRev = wpLerDono();
      const x = await wpCancelarSemSerie(dd => !dd || dd.uid === uid, dRev ? dRev.endpoint : undefined);
      return x.ok ? { ok: true } : { parcial: true };
    });
    if (!res || res.fim || !valida()) return;
    if (res.erro) { aviso({ tipo: "erro", texto: res.erro }); if (vivo.current) await carregar(); return; }
    aviso(res.ok ? { tipo: "ok", texto: "Notificações no telemóvel desactivadas." } : { tipo: "erro", texto: "As notificações no telemóvel foram desactivadas, mas não foi possível cancelar a subscrição deste navegador." });
    if (vivo.current) await carregar();
  });

  const caixa = (txt, cor = "#BDB3A0") => <div style={{ padding: "12px 14px", fontSize: "0.82em", lineHeight: 1.5, color: cor, borderBottom: "1px solid #1A1A1A" }}>{txt}</div>;
  const rotuloDisp = (d) => {
    const nome = [d.nome, d.rotulo, d.dispositivo, d.etiqueta].find(x => typeof x === "string" && x.trim());
    return nome || "Dispositivo";
  };
  const subDisp = (d) => {
    const eEste = local.dispositivoId != null && String(wpIdDispositivo(d)) === String(local.dispositivoId);
    const dt = [d.criado_em, d.registado_em, d.activado_em].find(x => typeof x === "string");
    let t = eEste ? "Este dispositivo" : "Outro dispositivo";
    if (dt) { try { t += ` · registado em ${fmtDataLuandaCurta(dt)}`; } catch (e) {} }
    return t;
  };

  const haBloco = prefsFase !== "ok" || !pronto || fase !== "ok" || local.indef || !!msg || (disponivel && !suportado && !iosPorInstalar);
  return (
    <GrupoConfig titulo="NOTIFICAÇÕES">
      {prefsFase === "a_carregar" && caixa("A verificar as tuas notificações…")}
      {prefsFase === "erro" && (
        <>
          {caixa("Não foi possível ler as tuas preferências de notificações. Não alterámos nada. Verifica a ligação e tenta de novo.", "#EF4444")}
          <LinhaConfig icone="refresh" titulo="Tentar de novo" onClick={recarregar} ultimo={!haBloco} />
        </>
      )}
      {prefsLidas && (
        <LinhaConfig icone="bell" tipo="toggle" titulo="Activar notificações"
          sub={aActivar ? "A activar…" : ligado ? (emailActivo && wpActivo ? "Telemóvel e e-mail." : emailActivo ? "Só por e-mail." : "Só no telemóvel.") : "Avisos no telemóvel e por e-mail."}
          ativo={ligado} onToggle={alternarTudo} ultimo={!haBloco && !faltaCanal} />
      )}
      {prefsLidas && faltaCanal && !aActivar && (
        <LinhaConfig icone="refresh" titulo="Concluir activação" sub={!wpActivo ? "Falta activar no telemóvel." : "Falta activar por e-mail."} onClick={activarTudo} ultimo={!haBloco} />
      )}
      {fase === "a_carregar" && prefsFase !== "a_carregar" && caixa("A verificar as notificações no telemóvel…")}
      {fase === "erro" && (
        <>
          {caixa("Não foi possível ver o estado das notificações no telemóvel. Verifica a ligação e tenta de novo.", "#EF4444")}
          <LinhaConfig icone="refresh" titulo="Tentar de novo" onClick={recarregar} ultimo />
        </>
      )}
      {fase === "ok" && disponivel && !suportado && !iosPorInstalar && caixa("Este navegador não permite notificações no telemóvel. As notificações dentro da Klaco continuam a funcionar.")}
      {fase === "ok" && local.indef && caixa("Não foi possível verificar as notificações neste navegador.", "#EF4444")}
      {msg && caixa(msg.texto, msg.tipo === "ok" ? "#22C55E" : "#EF4444")}

      {dialogo && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 200, animation: "slideUp 0.25s ease" }}>
          <div style={{ width: "100%", maxWidth: 480, maxHeight: "90vh", overflowY: "auto", background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "28px 24px 40px" }}>
            {dialogo.tipo === "este" && (<><div style={{ fontSize: "1.05em", fontWeight: 800, color: "#E8E0D0", marginBottom: 10 }}>Desactivar neste dispositivo?</div><p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 22 }}>Deixas de receber notificações neste telemóvel. As tuas escolhas ficam guardadas.</p><button onClick={() => desactivar(null)} style={{ width: "100%", background: "#EF4444", border: "none", borderRadius: 14, padding: "15px", color: "#fff", fontWeight: 800, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit", marginBottom: 10 }}>Desactivar</button></>)}
            {dialogo.tipo === "dispositivo" && (<><div style={{ fontSize: "1.05em", fontWeight: 800, color: "#E8E0D0", marginBottom: 10 }}>Desactivar este dispositivo?</div><p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 22 }}>{rotuloDisp(dialogo.dispositivo)} deixa de receber notificações. Os outros dispositivos não mudam.</p><button onClick={() => desactivar(dialogo.dispositivo)} style={{ width: "100%", background: "#EF4444", border: "none", borderRadius: 14, padding: "15px", color: "#fff", fontWeight: 800, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit", marginBottom: 10 }}>Desactivar</button></>)}
            {dialogo.tipo === "global" && (<><div style={{ fontSize: "1.05em", fontWeight: 800, color: "#E8E0D0", marginBottom: 10 }}>Desactivar em todos os dispositivos?</div><p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 22 }}>Deixas de receber notificações no telemóvel em todos os dispositivos. As tuas escolhas ficam guardadas e as notificações dentro da Klaco continuam a funcionar.</p><button onClick={() => desactivarTodos()} style={{ width: "100%", background: "#EF4444", border: "none", borderRadius: 14, padding: "15px", color: "#fff", fontWeight: 800, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit", marginBottom: 10 }}>Desactivar tudo</button></>)}
            <button onClick={() => setDialogo(null)} style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "15px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
          </div>
        </div>
      )}
    </GrupoConfig>
  );
}

function SettingsScreen({ docsLegais = DOCS_LEGAIS, acesso = null, state, reinicioOk = false, onReiniciar, onGuias, onConvidarAmigos, onBack, onAlterarPin, onConfigurarPin, onEliminarConta, onEditarDados, onVerDespesas, onVerEntradas, onOpenConvite, onVerEtiquetas, onOpenPlano, planoSub, onOpenAvaliacao, isAdmin, onOpenAdmin, onLogout, diasTeste, pushCtx, onPushDisponivel, onGuiaPush }) {
  const [mostrarSuporte, setMostrarSuporte] = useState(false);
  const [confirmarLogout, setConfirmarLogout] = useState(false);
  const [docLegal, setDocLegal] = useState(null);
  // Condição oficial do servidor (App); sem ela, o estado do perfil só para apresentar.
  const confirmado = !!(acesso && acesso.confirmado);
  const recompensa = confirmado && acesso.condicao === "acesso_recompensa";
  const paga = confirmado ? acesso.condicao === "subscricao_activa" : acessoPagoValido(state.estadoConta, state.acessoAte);
  const nomePlano = (acesso ? acesso.plano : state.planoAtivo) === "anual" ? "Anual" : (acesso ? acesso.plano : state.planoAtivo) === "mensal" ? "Mensal" : "";
  const ateIso = acesso ? acesso.ate : state.acessoAte;
  const fmtD = (iso) => { try { return fmtDataLuandaCurta(iso); } catch (e) { return iso; } };

  return (
    <div style={S.screen}>
      <div style={{ padding: "8px 20px 0" }}>
        <div style={{ fontSize: "1.8em", fontWeight: 800, letterSpacing: "-0.02em", color: "#F2EBDD" }}>Definições</div>
      </div>
      <div style={{ padding: "0 16px" }}>
        {/* Cartão de conta — nome + estado (ADMIN, conta ativa ou teste) */}
        <div style={{ marginTop: 16, background: "#101010", border: `1px solid ${isAdmin ? "#F59E0B" : (paga || recompensa) ? "#22C55E" : "rgba(245,158,11,0.28)"}`, borderRadius: 18, padding: 16, display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 50, height: 50, borderRadius: "50%", background: "#F59E0B", color: "#1A1203", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.35em", fontWeight: 800, flexShrink: 0 }}>
            {(state.nome || "?").charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "1.05em", fontWeight: 800, color: "#F2EBDD" }}>{state.nome || "A minha conta"}</div>
            {isAdmin ? (
              <div style={{ display: "inline-block", marginTop: 4, padding: "2px 10px", borderRadius: 20, background: "#F59E0B", color: "#080808", fontSize: "0.72em", fontWeight: 800, letterSpacing: "0.08em" }}>ADMIN</div>
            ) : recompensa ? (
              <div style={{ fontSize: "0.8em", color: "#22C55E", fontWeight: 600, marginTop: 3, display: "flex", alignItems: "center", gap: 5 }}>
                <Icone nome="gift" size={14} sw={2.4} />Acesso por recompensa{ateIso ? ` · até ${fmtD(ateIso)}` : ""}
              </div>
            ) : paga ? (
              <div style={{ fontSize: "0.8em", color: "#22C55E", fontWeight: 600, marginTop: 3, display: "flex", alignItems: "center", gap: 5 }}>
                <Icone nome="check" size={14} sw={2.4} />{confirmado ? "Subscrição activa" : "Conta ativa"}{nomePlano ? ` · ${nomePlano}` : ""}{ateIso ? ` · até ${fmtD(ateIso)}` : ""}
              </div>
            ) : (
              <div style={{ fontSize: "0.82em", color: "#BDB3A0", marginTop: 3 }}>
                {typeof diasTeste === "number" ? `Teste grátis · ${diasTeste} ${diasTeste === 1 ? "dia" : "dias"}` : "Conta gratuita · período de teste"}
              </div>
            )}
          </div>
          {!isAdmin && !paga && !recompensa && (
            <button onClick={onOpenPlano}
              style={{ padding: "9px 14px", borderRadius: 20, background: "#F59E0B", color: "#1A1203", border: "none", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
              Pagar já
            </button>
          )}
        </div>

        {isAdmin && (
          <GrupoConfig titulo="ADMINISTRAÇÃO">
            <LinhaConfig icone="wrench" titulo="Painel de administração" sub="Utilizadores, pagamentos e convites" onClick={onOpenAdmin} ultimo />
          </GrupoConfig>
        )}

        <GrupoConfig titulo="CONTA">
          {!isAdmin && <LinhaConfig icone="card" titulo="Meu plano" sub={planoSub} onClick={onOpenPlano} />}
          <LinhaConfig icone="user" titulo="Editar os meus dados" sub="Nome, rendimento, datas e percentagens" onClick={onEditarDados} ultimo />
        </GrupoConfig>

        {(onAlterarPin || onConfigurarPin) && (
          <GrupoConfig titulo="SEGURANÇA">
            {onAlterarPin
              ? <LinhaConfig icone="shield" titulo="Código de acesso" sub="Alterar o código de 4 dígitos" onClick={onAlterarPin} ultimo />
              : <LinhaConfig icone="shield" titulo="Código de acesso seguro" sub="Definir o código de 4 dígitos" onClick={onConfigurarPin} ultimo />}
          </GrupoConfig>
        )}

        {/* Notificações: uma só opção lida e gravados no servidor (nada em perfis.dados). */}
        {pushCtx ? <NotificacoesPushSecao ctx={pushCtx} onDisponivel={onPushDisponivel} onGuia={onGuiaPush} /> : null}

        <GrupoConfig titulo="O TEU DINHEIRO">
          <LinhaConfig icone="list" titulo="Todas as despesas" sub="Ver, editar ou apagar" onClick={onVerDespesas} />
          <LinhaConfig icone="arrowin" titulo="Todas as entradas" sub="13º, bónus, subsídios e mais" onClick={onVerEntradas} />
          <LinhaConfig icone="tag" titulo="As minhas etiquetas" sub="Descrições guardadas para lançar mais rápido" onClick={onVerEtiquetas} ultimo={!reinicioOk} />
          {reinicioOk && <LinhaConfig icone="refresh" titulo="Recomeçar vida financeira" sub="Eliminar o histórico e começar um novo planeamento" onClick={onReiniciar} ultimo />}
        </GrupoConfig>

        <GrupoConfig titulo="COMUNIDADE E AJUDA">
          <LinhaConfig icone="users" titulo="Convidar amigos" sub="Convida amigos para a KLACO" onClick={onConvidarAmigos || onOpenConvite} />
          <LinhaConfig icone="bulb" titulo="Perguntas frequentes" onClick={onGuias} />
          <LinhaConfig icone="star" titulo="Deixar a tua opinião" sub="Avalia a Klaco e diz-nos o que achas" onClick={onOpenAvaliacao} />
          <LinhaConfig icone="chat" titulo="Suporte e dúvidas" sub="Pagamentos, sugestões e problemas técnicos" onClick={() => setMostrarSuporte(true)} ultimo />
        </GrupoConfig>

        <GrupoConfig titulo="INFORMAÇÕES LEGAIS">
          <LinhaConfig icone="book" titulo="Termos de Uso" sub="Como podes usar a Klaco" onClick={() => setDocLegal("termos")} />
          <LinhaConfig icone="refresh" titulo="Política de Reembolso" sub="Como desistir de um pagamento" onClick={() => setDocLegal("reembolso")} />
          <LinhaConfig icone="shield" titulo="Política de Segurança" sub="Como protegemos a tua conta" onClick={() => setDocLegal("seguranca")} ultimo />
        </GrupoConfig>

        {/* Eliminar conta: definitivo e separado de «Recomeçar vida financeira» (que só apaga o histórico). */}
        <GrupoConfig>
          <LinhaConfig icone="alert" tipo="perigo" titulo="Eliminar conta" sub="Apagar a tua conta de forma definitiva" onClick={onEliminarConta} ultimo />
        </GrupoConfig>

        {/* SAIR DA CONTA — visível, com confirmação antes de terminar a sessão */}
        <GrupoConfig>
          <LinhaConfig icone="logout" tipo="perigo" titulo="Sair da conta" sub="Terminar sessão neste aparelho" onClick={() => setConfirmarLogout(true)} ultimo />
        </GrupoConfig>
      </div>

      {mostrarSuporte && <SuporteModal onFechar={() => setMostrarSuporte(false)} />}
      {docLegal && <DocumentoLegal docId={docLegal} docs={docsLegais} onFechar={() => setDocLegal(null)} onAbrir={setDocLegal} />}

      {confirmarLogout && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 200, animation: "slideUp 0.25s ease" }}>
          <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "28px 24px 40px" }}>
            <div style={{ fontSize: "1.05em", fontWeight: 800, color: "#E8E0D0", marginBottom: 10 }}>Sair da conta?</div>
            <p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 22 }}>
              Terás de confirmar novamente o teu email ou telefone para entrar.
            </p>
            <button onClick={onLogout}
              style={{ width: "100%", background: "#EF4444", border: "none", borderRadius: 14, padding: "15px", color: "#fff", fontWeight: 800, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit", marginBottom: 10 }}>
              Sair
            </button>
            <button onClick={() => setConfirmarLogout(false)}
              style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "15px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit" }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── EDITAR OS MEUS DADOS ──────────────────────────────────────────────────────
function EditarDadosScreen({ state, onSave, onBack, reinicioOk = false, onReiniciar }) {
  const [nome, setNome] = useState(state.nome || "");
  const [salario, setSalario] = useState(String(state.salario));
  const [salarioDisplay, setSalarioDisplay] = useState(
    state.salario ? String(state.salario).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ""
  );
  const [dataRecebimento, setDataRecebimento] = useState(state.dataRecebimento);
  const [proximoPagamento, setProximoPagamento] = useState(state.proximoPagamento);
  const [pct, setPct] = useState({ ...state.pct });
  const [guardado, setGuardado] = useState(false);
  const [aGuardar, setAGuardar] = useState(false);
  // «Em breve»: o rendimento ainda não foi recebido. Só muda quando a pessoa o confirma aqui, explicitamente.
  const emBreve = !!state.semEntradaInicial;
  const [recebeu, setRecebeu] = useState(false);
  const primeiroRecebimento = emBreve && recebeu;
  const escolherRecebeu = (sim) => {
    setRecebeu(sim);
    if (sim) { setDataRecebimento(hojeLuanda()); if (soData(proximoPagamento) && soData(proximoPagamento) <= hojeLuanda()) setProximoPagamento(""); }
    else { setDataRecebimento(state.dataRecebimento); setProximoPagamento(state.proximoPagamento); }
  };

  const handleSalario = (raw) => {
    const { valor, display } = parseValorInput(raw);
    setSalario(valor ? String(valor) : "");
    setSalarioDisplay(display);
  };

  const handlePct = (id, raw) => {
    if (raw === "" || raw === "-") { setPct(prev => ({ ...prev, [id]: "" })); return; }
    const val = Math.min(100, Math.max(0, parseInt(raw) || 0));
    setPct(prev => ({ ...prev, [id]: val }));
  };

  const totalPct = Object.values(pct).reduce((a, b) => a + (parseInt(b) || 0), 0);
  const sal = parseFloat(salario) || 0;
  // Datas: validadas antes de gravar (períodos já fechados não se alteram aqui).
  const erroDatas = validarEdicaoDatas(state, { dataRecebimento, proximoPagamento, primeiroRecebimento });
  const periodoFechado = Array.isArray(state.historicoPeriodos) && state.historicoPeriodos.length > 0;
  const valid = sal > 0 && totalPct === 100 && !erroDatas;

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Os meus dados</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        {/* Aviso: alterar não apaga o histórico */}
        <div style={{ background: "#101010", border: "1px solid #1C1C1C", borderRadius: 14, padding: "12px 14px", marginBottom: 20, fontSize: "0.82em", color: "#BDB3A0", lineHeight: 1.55 }}>
          Alterar o rendimento, as datas ou as percentagens actualiza o período actual e <strong style={{ color: "#E8E0D0" }}>não elimina o teu histórico anterior</strong>.
          {reinicioOk && (
            <>
              {" "}Se queres começar de novo, do zero, existe uma opção própria:{" "}
              {onReiniciar && (
                <button onClick={onReiniciar}
                  style={{ background: "transparent", border: "none", padding: 0, color: "#F59E0B", fontWeight: 700, fontSize: "1em", cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>
                  Recomeçar vida financeira
                </button>
              )}
              {!onReiniciar && <strong style={{ color: "#F59E0B" }}>Recomeçar vida financeira</strong>}
              {" "}(Definições → O teu dinheiro).
            </>
          )}
        </div>
        <div style={S.field}>
          <label style={S.label}>O TEU NOME</label>
          <input type="text" value={nome} onChange={e => setNome(e.target.value)} placeholder="O teu nome" style={S.input} />
        </div>
        <div style={S.field}>
          <label style={S.label}>RENDIMENTO MENSAL (Kz)</label>
          <div style={{ ...S.inputGroup, marginTop: 0 }}>
            <span style={S.currency}>Kz</span>
            <input type="text" inputMode="numeric" value={salarioDisplay} onChange={e => handleSalario(e.target.value)}
              placeholder="0" style={S.bigInput} />
          </div>
        </div>
        {emBreve && (
          <div style={S.field}>
            <label style={S.label}>JÁ RECEBESTE O TEU RENDIMENTO?</label>
            <div style={{ display: "flex", gap: 8 }}>
              {[[true, "Sim, já recebi"], [false, "Ainda não"]].map(([v, rot]) => (
                <button key={String(v)} onClick={() => escolherRecebeu(v)} aria-pressed={recebeu === v}
                  style={{ flex: 1, padding: "12px 10px", borderRadius: 12, background: recebeu === v ? "#F59E0B1F" : "#0A0A0A", border: `1px solid ${recebeu === v ? "#F59E0B" : "#222"}`, color: recebeu === v ? "#F59E0B" : "#BDB3A0", fontWeight: 700, fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit" }}>{rot}</button>
              ))}
            </div>
            <div style={{ fontSize: "0.78em", color: "#9F9582", marginTop: 6, lineHeight: 1.45 }}>
              {recebeu ? "O teu número do dia passa a ser calculado a partir da data em que recebeste." : "Enquanto não recebes, o teu número continua «Em breve»."}
            </div>
          </div>
        )}
        {(!emBreve || recebeu) && (
        <div style={S.field}>
          <label style={S.label}>{primeiroRecebimento ? "DATA EM QUE RECEBESTE" : "DATA DO ÚLTIMO PAGAMENTO"}</label>
          <input type="date" value={dataRecebimento} onChange={e => setDataRecebimento(e.target.value)} disabled={periodoFechado && !primeiroRecebimento} max={primeiroRecebimento ? hojeLuanda() : undefined}
            style={{ ...S.dateInput, ...(periodoFechado && !primeiroRecebimento ? { opacity: 0.55 } : {}) }} />
          {periodoFechado && !primeiroRecebimento && (
            <div style={{ fontSize: "0.78em", color: "#9F9582", marginTop: 6, lineHeight: 1.45 }}>
              O período actual começou quando confirmaste o pagamento. Para proteger o teu histórico, esta data não se altera aqui.
            </div>
          )}
        </div>
        )}
        <div style={S.field}>
          <label style={S.label}>DATA DO PRÓXIMO PAGAMENTO</label>
          <input type="date" value={proximoPagamento} onChange={e => setProximoPagamento(e.target.value)} style={S.dateInput} />
          {erroDatas && (
            <div role="alert" style={{ fontSize: "0.8em", color: "#EF4444", marginTop: 6, lineHeight: 1.45 }}>{erroDatas}</div>
          )}
        </div>

        <label style={{ ...S.label, marginBottom: 12, display: "block" }}>PERCENTAGENS</label>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          {CATS.map(c => (
            <div key={c.id} style={{ background: "#0A0A0A", border: `1px solid ${c.color}30`, borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontWeight: 600, fontSize: "0.9em", color: "#DDD", display: "inline-flex", alignItems: "center", gap: 6 }}><Emo e={c.emoji} size={16} color={c.color} /> {c.label}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input type="number" min="0" max="100" value={pct[c.id]} onChange={e => handlePct(c.id, e.target.value)}
                    style={{ width: 52, background: "#111", border: `1px solid ${c.color}60`, borderRadius: 8, padding: "5px 8px", color: c.color, fontWeight: 800, fontFamily: "inherit", outline: "none", textAlign: "center", fontSize: "0.95em" }} />
                  <span style={{ color: "#8A8070" }}>%</span>
                </div>
              </div>
              <div style={{ height: 4, background: "#1A1A1A", borderRadius: 2, overflow: "hidden" }}>
                <div style={{ width: `${pct[c.id]}%`, height: "100%", background: c.color, transition: "width 0.3s" }} />
              </div>
              <div style={{ fontSize: "0.75em", color: c.color, marginTop: 5 }}>{fmtKz(sal * pct[c.id] / 100)}</div>
            </div>
          ))}
          <div style={{ textAlign: "center", fontSize: "0.82em", fontWeight: 700, color: totalPct === 100 ? "#22C55E" : "#EF4444", padding: "6px", borderRadius: 8, background: totalPct === 100 ? "#22C55E10" : "#EF444410" }}>
            {totalPct === 100 ? <><Icone nome="check" size={15} sw={2.4} /> 100% — perfeito!</> : `Total: ${totalPct}%`}
          </div>
        </div>

        <button disabled={!valid || aGuardar} onClick={async () => {
            if (aGuardar) return;
            setAGuardar(true);
            let r = null;
            try { r = await onSave({ nome: nome.trim(), salario: sal, dataRecebimento, proximoPagamento, pct, ...(primeiroRecebimento ? { semEntradaInicial: false, periodoSalarioConfirmado: dataRecebimento } : {}) }); } catch (e) { r = { ok: false }; }
            setAGuardar(false);
            if (r && r.ok) { setGuardado(true); setTimeout(() => setGuardado(false), 2600); } // sucesso só depois de o servidor confirmar
          }}
          style={{ ...S.btn, opacity: valid && !aGuardar ? 1 : 0.4, marginBottom: 12 }}>
          {aGuardar ? "A guardar…" : "Guardar alterações"}
        </button>
        {guardado && (
          <div style={{ background: "#0A1A0A", border: "1px solid #22C55E40", borderRadius: 12, padding: "12px 16px", marginBottom: 20, animation: "slideUp 0.2s ease", display: "flex", alignItems: "center", gap: 8 }}>
            <Icone nome="check" size={16} sw={2.6} />
            <span style={{ fontSize: "0.86em", color: "#22C55E", fontWeight: 600 }}>Guardado. O teu número já reflete as alterações.</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── RECOMEÇAR VIDA FINANCEIRA ─────────────────────────────────────────────────
// Elimina o histórico financeiro e começa um novo planeamento, na mesma conta e com a mesma subscrição.
// Fluxo: aviso → nova configuração → resumo → confirmação (escrever RECOMEÇAR) → resultado.
// O sucesso só é mostrado depois de o servidor confirmar (RPC reiniciar_vida_financeira). O aviso do
// início aparece sempre que a operação é iniciada, mesmo que o guia já tenha sido visto.
const FRASE_REINICIO = "RECOMEÇAR";
// Operações de reforço com resultado incerto: o UUID guarda-se (antes de chamar a RPC) em localStorage por utilizador,
// para sobreviver a actualizar a página; só se apaga com resultado definitivo (aplicado ou recusado) ou ao fim de 30 dias.
const chaveOpsReforco = (uid) => `klaco_reforcos_incertos:${uid}`;
const opsReforcoMemoria = {};
function lerOpsReforco(uid) {
  let ops = null;
  try { ops = JSON.parse(localStorage.getItem(chaveOpsReforco(uid)) || "null"); } catch (e) { /* sem armazenamento */ }
  if (!ops || typeof ops !== "object" || Array.isArray(ops)) ops = opsReforcoMemoria[uid] || {};
  const limite = Date.now() - 30 * 86400000;
  return Object.fromEntries(Object.entries(ops).filter(([, o]) => o && typeof o.operacao === "string" && Number(o.criadoEm) > limite));
}
// Devolve true só se a operação ficou realmente guardada em localStorage (confirmada por leitura): sem isso o UUID não
// seria recuperável depois de actualizar a página e o reforço não pode ser enviado.
function gravarOpsReforco(uid, ops) {
  opsReforcoMemoria[uid] = ops;
  try {
    const txt = JSON.stringify(ops);
    localStorage.setItem(chaveOpsReforco(uid), txt);
    return localStorage.getItem(chaveOpsReforco(uid)) === txt;
  } catch (e) { return false; }
}
// Operações pendentes. Versão nova: { operacao, criadoEm, objectivoId, valor, periodo, categoria }. Versão anterior (sem
// «categoria»): só { operacao, criadoEm }, com a chave «uid|objectivo|valor|periodo»; retoma-se com a assinatura antiga e
// nunca se lhe atribui categoria.
function pendentesReforco(ops, uid, objectivos) {
  const lista = [];
  Object.entries(ops).forEach(([chave, op]) => {
    if (op && typeof op.categoria === "string" && IDS_CATS.includes(op.categoria) && op.objectivoId !== undefined && Number.isFinite(Number(op.valor)) && typeof op.periodo === "string") {
      lista.push({ chave, op, legado: false, p: { objectivoId: op.objectivoId, valor: Number(op.valor), periodo: op.periodo, categoria: op.categoria } });
    } else if (op && op.categoria === undefined && chave.startsWith(`${uid}|`)) {
      const partes = chave.slice(uid.length + 1).split("|");
      if (partes.length < 3) return;
      const periodo = partes[partes.length - 1], valor = Number(partes[partes.length - 2]), idTxt = partes.slice(0, -2).join("|");
      const obj = (objectivos || []).find(g => g && String(g.id) === idTxt);
      if (obj && Number.isFinite(valor) && valor > 0) lista.push({ chave, op, legado: true, p: { objectivoId: obj.id, valor, periodo, categoria: null } });
    }
  });
  return lista.sort((a, b) => Number(a.op.criadoEm) - Number(b.op.criadoEm));
}
const novoUuid = () => (typeof crypto !== "undefined" && crypto.randomUUID)
  ? crypto.randomUUID()
  : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); });
const MSG_REINICIO = {
  rendimento_invalido: "O rendimento indicado não é válido.",
  datas_invalidas: "Confirma as datas dos pagamentos.",
  percentagens_invalidas: "As percentagens têm de ser números inteiros e somar 100%.",
  tipo_rendimento_invalido: "Confirma o tipo de rendimento.",
  nao_disponivel: "Esta opção não está disponível neste momento.",
  reinicio_pendente: "Há um reinício por confirmar. Confirma-o primeiro.",
  armazenamento_falhou: "Não foi possível guardar o registo local da operação, por segurança não a iniciámos. Nada foi apagado. Liberta espaço ou desactiva o modo privado e tenta de novo.",
  dados_a_actualizar: "Estamos a actualizar os teus dados a partir do servidor. Tenta daqui a instantes.",
  sessao_alterada: "A sessão mudou. Entra de novo e repete.",
  nao_autenticado: "A tua sessão expirou. Entra de novo.",
  sem_configuracao: "A tua conta ainda não tem o planeamento configurado.",
};

function ReiniciarVidaFinanceiraScreen({ state, pendente = null, onVoltar, onExecutar, onVerificar, onConcluir }) {
  const hoje = hojeLuanda();
  const dataInicial = (soData(state.dataRecebimento) && soData(state.dataRecebimento) <= hoje) ? soData(state.dataRecebimento) : hoje;
  const proximoInicial = (soData(state.proximoPagamento) && soData(state.proximoPagamento) > hoje)
    ? soData(state.proximoPagamento)
    : mesSeguinte(hoje, numSeguro(state.diaPagamento) || Number(hoje.slice(8, 10)));

  // «pendente»: operação por confirmar (resultado incerto, mesmo depois de um refresh). Retoma-se com o MESMO
  // identificador, a MESMA revisão e a MESMA configuração; nunca se gera uma operação nova enquanto existir.
  const [passo, setPasso] = useState(pendente ? "resultado" : "aviso"); // aviso | config | resumo | confirmar | resultado
  const [disp, setDisp] = useState(null);       // null = a verificar | true | false
  const [salario, setSalario] = useState(String(state.salario || ""));
  const [salarioDisplay, setSalarioDisplay] = useState(state.salario ? parseValorInput(String(state.salario).replace(".", ",")).display : "");
  const [pct, setPct] = useState({ ...DEFAULT_PCT, ...(state.pct || {}) });
  const [variavel, setVariavel] = useState(!!state.rendimentoVariavel);
  const [comecouAgora, setComecouAgora] = useState(false);
  const [dataRecebimento, setDataRecebimento] = useState(dataInicial);
  const [proximoPagamento, setProximoPagamento] = useState(proximoInicial);
  const [apagarObjectivos, setApagarObjectivos] = useState(false);
  const [frase, setFrase] = useState("");
  const [aExecutar, setAExecutar] = useState(false);
  const [aviso, setAviso] = useState(null);           // mensagem de erro (nada foi apagado)
  const [resultado, setResultado] = useState(pendente ? "verificando" : null);   // null | "ok" | "conflito" | "incerto" | "verificando" | "nao_aplicado"
  const operacao = useRef(pendente ? pendente.operacaoId : novoUuid()); // o mesmo identificador em todas as tentativas desta operação
  const emCurso = useRef(false);                      // impede execuções duplicadas
  const revisaoAntes = useRef(pendente ? Number(pendente.revisaoEsperada) || 0 : (state.revisaoFinanceira || 0));
  const usada = useRef(pendente ? { config: pendente.config, apagar: !!pendente.apagarObjectivos } : null); // configuração da operação em curso

  useEffect(() => {
    let vivo = true;
    reinicioDisponivelNoServidor().then(ok => { if (vivo) setDisp(ok); });
    return () => { vivo = false; };
  }, []);

  const sal = parseFloat(salario) || 0;
  const numPct = (id) => Math.max(0, Math.min(100, parseInt(pct[id], 10) || 0));
  const totalPct = CATS.reduce((t, c) => t + numPct(c.id), 0);
  const recEfectiva = comecouAgora ? hoje : dataRecebimento;
  const erroDatas = (() => {
    if (!proximoPagamento || !recEfectiva) return "Indica as datas.";
    if (!comecouAgora && recEfectiva > hoje) return "O último pagamento não pode ser no futuro.";
    if (proximoPagamento <= hoje) return "O próximo pagamento tem de ser no futuro.";
    if (proximoPagamento <= recEfectiva) return "O próximo pagamento tem de ser depois do último.";
    return null;
  })();
  const configValida = sal > 0 && totalPct === 100 && !erroDatas;
  const objectivos = Array.isArray(state.objectivos) ? state.objectivos : [];
  const nDespesas = (state.despesas || []).length;
  const nEntradas = (state.entradasExtra || []).length;
  const nPeriodos = (state.historicoPeriodos || []).length;
  const fraseOk = frase.trim().toUpperCase() === FRASE_REINICIO;
  const bloqueadoUI = aExecutar || resultado === "verificando";

  const handlePct = (id, raw) => {
    if (raw === "") { setPct(prev => ({ ...prev, [id]: "" })); return; }
    setPct(prev => ({ ...prev, [id]: Math.min(100, Math.max(0, parseInt(raw, 10) || 0)) }));
  };
  const fmtD = (iso) => { try { const [a, m, d] = iso.split("-"); return `${d}/${m}/${a}`; } catch (e) { return iso; } };

  const aplicarResultado = (r) => {
    if (r.estado === "ok") { setResultado("ok"); setPasso("resultado"); }
    else if (r.estado === "conflito") { setResultado("conflito"); setPasso("resultado"); }
    else if (r.estado === "incerto") { setResultado("incerto"); setPasso("resultado"); verificar(); }
    else if (r.estado === "erro_gravacao") { setAviso("Não foi possível iniciar o reinício. Nada foi apagado. Verifica a sessão e a ligação e tenta de novo."); }
    else if (r.estado === "recusado") { setAviso((MSG_REINICIO[r.codigo] || "Não foi possível recomeçar.") + " Nada foi apagado."); }
  };

  const executar = async () => {
    if (emCurso.current || !fraseOk || !configValida) return;
    emCurso.current = true; setAExecutar(true); setAviso(null);
    try {
      const config = {
        salario: sal, dataRecebimento: recEfectiva, proximoPagamento,
        pct: { necessidades: numPct("necessidades"), qualidade: numPct("qualidade"), investimento: numPct("investimento") },
        rendimentoVariavel: variavel, semEntradaInicial: comecouAgora,
      };
      if (!usada.current) usada.current = { config, apagar: apagarObjectivos && objectivos.length > 0 };
      const r = await onExecutar({ operacao: operacao.current, config: usada.current.config, apagarObjectivos: usada.current.apagar });
      if (r && r.estado !== "em_curso") aplicarResultado(r);
    } finally { emCurso.current = false; setAExecutar(false); }
  };
  // Repetir a MESMA operação (mesmo identificador, revisão e configuração): seguro, o servidor nunca a aplica duas vezes.
  const repetirMesmaOperacao = async () => {
    if (emCurso.current || !usada.current) return;
    emCurso.current = true; setAExecutar(true); setResultado("verificando"); setPasso("resultado");
    try {
      const r = await onExecutar({ operacao: operacao.current, config: usada.current.config, apagarObjectivos: usada.current.apagar });
      if (r && r.estado !== "em_curso") aplicarResultado(r);
      else setResultado("nao_aplicado");
    } finally { emCurso.current = false; setAExecutar(false); }
  };

  // Resultado incerto: consulta o servidor antes de permitir nova tentativa.
  const verificar = async () => {
    setResultado("verificando");
    const r = await onVerificar(operacao.current, revisaoAntes.current);
    if (r.estado === "ok") setResultado("ok");
    else if (r.estado === "conflito") setResultado("conflito");
    else if (r.estado === "nao_aplicado") setResultado("nao_aplicado");
    else setResultado("incerto");
  };
  // Depois de um refresh com um reinício por confirmar: confirma no servidor logo à entrada.
  const verificarRef = useRef(null); verificarRef.current = verificar;
  const eraPendente = useRef(!!pendente);
  useEffect(() => { if (eraPendente.current && verificarRef.current) verificarRef.current(); }, []);

  const card = { background: "#101010", border: "1px solid #1C1C1C", borderRadius: 16, padding: "14px 16px", marginBottom: 14 };
  const titulo = { fontSize: "0.72em", fontWeight: 700, letterSpacing: "0.09em", color: "#9F9582", marginBottom: 8 };
  const linha = (txt, ok) => (
    <div key={txt} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: "0.88em", color: "#D8D0C0", lineHeight: 1.45, marginBottom: 6 }}>
      <span style={{ flexShrink: 0, marginTop: 2 }}><Icone nome={ok ? "check" : "x"} size={14} color={ok ? "#22C55E" : "#EF4444"} sw={2.6} /></span><span>{txt}</span>
    </div>
  );
  const voltar = () => {
    if (bloqueadoUI) return;
    setAviso(null);
    if (passo === "config") setPasso("aviso");
    else if (passo === "resumo") setPasso("config");
    else if (passo === "confirmar") { setFrase(""); setPasso("resumo"); }
    else onVoltar();
  };
  const botaoSecundario = { width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "15px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit", marginTop: 10 };

  // ── Resultado ──
  if (passo === "resultado") {
    const msg = {
      ok: ["Vida financeira reiniciada", "O servidor confirmou. O histórico anterior foi eliminado e o novo planeamento já está activo.", "#22C55E"],
      conflito: ["Os teus dados já tinham sido actualizados", "Os dados desta conta foram alterados noutro aparelho ou versão da app. Carregámos o que está guardado no servidor e não apagámos nada agora. Confirma o que vês no painel.", "#F59E0B"],
      verificando: ["A confirmar com o servidor…", "Não recebemos uma resposta clara. Estamos a verificar se o reinício foi feito. Aguarda um momento e não repitas a operação.", "#F59E0B"],
      incerto: ["Ainda não conseguimos confirmar", "Não conseguimos saber se o reinício foi feito. Para evitar apagar duas vezes, não o repetimos sem saber. Verifica a ligação e toca em «Verificar de novo».", "#EF4444"],
      nao_aplicado: ["Ainda não vemos o reinício no servidor", "Pode estar a terminar. Aguarda uns segundos e toca em «Verificar de novo». Se continuar sem aparecer, podes tentar de novo: repetimos a mesma operação, por isso nunca é feita duas vezes. Até haver confirmação, as alterações aos teus dados financeiros ficam em pausa.", "#F59E0B"],
    }[resultado] || ["", "", "#F59E0B"];
    return (
      <div style={S.screen}>
        <div style={{ padding: "40px 20px 0", textAlign: "center" }}>
          <div style={{ marginBottom: 14 }}><Sol size={44} /></div>
          <div style={{ fontSize: "1.25em", fontWeight: 800, color: msg[2], marginBottom: 10 }}>{msg[0]}</div>
          <p style={{ fontSize: "0.92em", color: "#BDB3A0", lineHeight: 1.6, marginBottom: 24 }}>{msg[1]}</p>
          {resultado === "ok" && <button onClick={onConcluir} style={S.btn}>Ver o meu painel</button>}
          {resultado === "conflito" && <button onClick={onConcluir} style={S.btn}>Ver o meu painel</button>}
          {resultado === "incerto" && <button onClick={verificar} style={S.btn}>Verificar de novo</button>}
          {resultado === "nao_aplicado" && (
            <>
              <button onClick={verificar} style={S.btn}>Verificar de novo</button>
              <button onClick={repetirMesmaOperacao} style={botaoSecundario}>Tentar de novo (mesma operação)</button>
              <button onClick={onVoltar} style={botaoSecundario}>Sair</button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={voltar} disabled={bloqueadoUI} style={{ ...S.backBtn, opacity: bloqueadoUI ? 0.4 : 1 }}>← Voltar</button>
        <div style={S.screenTitle}>Recomeçar vida financeira</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>

        {passo === "aviso" && (
          <>
            <div style={{ background: "#1A0D0D", border: "1px solid #EF444450", borderRadius: 16, padding: "14px 16px", marginBottom: 14 }}>
              <div style={{ fontSize: "0.95em", fontWeight: 800, color: "#F87171", marginBottom: 6 }}>Atenção: isto elimina dados de forma definitiva</div>
              <div style={{ fontSize: "0.86em", color: "#E8C8C0", lineHeight: 1.55 }}>
                Vais apagar o teu histórico financeiro e começar um novo planeamento, na mesma conta. <strong>Não é possível desfazer.</strong> Se só mudaste de rendimento ou de datas, usa «Editar os meus dados»: o histórico mantém-se.
              </div>
            </div>
            <div style={card}>
              <div style={titulo}>O QUE VAI SER ELIMINADO</div>
              {linha("Todas as despesas", false)}
              {linha("Todas as entradas extra (13º, bónus, subsídios)", false)}
              {linha("O histórico dos períodos anteriores e os saldos transportados", false)}
              {linha("Os objectivos, só se escolheres apagá-los no passo seguinte", false)}
            </div>
            <div style={card}>
              <div style={titulo}>O QUE FICA</div>
              {linha("A tua conta: nome, telefone e email", true)}
              {linha("O PIN e a biometria", true)}
              {linha("A tua subscrição, o histórico de pagamentos e o período experimental", true)}
              {linha("O teu código de convite, os convidados e as recompensas", true)}
              {linha("As preferências de notificações e as etiquetas", true)}
              {linha("Os termos aceites e os guias já vistos", true)}
            </div>
            {disp === false && <div role="alert" style={{ color: "#EF4444", fontSize: "0.88em", marginBottom: 12 }}>Esta opção não está disponível neste momento.</div>}
            <button disabled={disp !== true} onClick={() => setPasso("config")} style={{ ...S.btn, opacity: disp === true ? 1 : 0.4 }}>
              {disp === null ? "A verificar…" : "Continuar"}
            </button>
            <button onClick={onVoltar} style={botaoSecundario}>Cancelar</button>
          </>
        )}

        {passo === "config" && (
          <>
            <div style={{ fontSize: "0.88em", color: "#BDB3A0", lineHeight: 1.55, marginBottom: 16 }}>Confirma ou altera o teu novo planeamento.</div>
            <div style={S.field}>
              <label style={S.label}>RENDIMENTO MENSAL (Kz)</label>
              <div style={{ ...S.inputGroup, marginTop: 0 }}>
                <span style={S.currency}>Kz</span>
                <input type="text" inputMode="decimal" value={salarioDisplay} aria-label="Rendimento mensal"
                  onChange={e => { const { valor, display } = parseValorInput(e.target.value); setSalario(valor ? String(valor) : ""); setSalarioDisplay(display); }}
                  placeholder="0" style={S.bigInput} />
              </div>
            </div>
            <div style={S.field}>
              <label style={S.label}>O TEU RENDIMENTO É SEMPRE IGUAL?</label>
              <div style={{ display: "flex", gap: 8 }}>
                {[[false, "Fixo, é sempre igual"], [true, "Varia todos os meses"]].map(([v, t]) => (
                  <button key={t} onClick={() => setVariavel(v)} aria-pressed={variavel === v}
                    style={{ flex: 1, background: variavel === v ? "#F59E0B15" : "#0A0A0A", border: `1px solid ${variavel === v ? "#F59E0B" : "#222"}`, borderRadius: 12, padding: "12px", cursor: "pointer", fontFamily: "inherit", color: variavel === v ? "#F59E0B" : "#8A8070", fontSize: "0.85em", fontWeight: 700 }}>{t}</button>
                ))}
              </div>
            </div>
            <button onClick={() => setComecouAgora(v => !v)} aria-pressed={comecouAgora}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", background: "#0A0A0A", border: `1px solid ${comecouAgora ? "#F59E0B" : "#222"}`, borderRadius: 12, padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", textAlign: "left", marginBottom: 20 }}>
              <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${comecouAgora ? "#F59E0B" : "#444"}`, background: comecouAgora ? "#F59E0B" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                {comecouAgora && <Icone nome="check" size={14} color="#000" sw={3} />}
              </div>
              <span style={{ fontSize: "0.85em", color: "#E8E0D0" }}>Ainda não recebi nenhum pagamento neste novo planeamento</span>
            </button>
            {!comecouAgora && (
              <div style={S.field}>
                <label style={S.label}>DATA DO ÚLTIMO PAGAMENTO</label>
                <input type="date" value={dataRecebimento} max={hoje} onChange={e => setDataRecebimento(e.target.value)} style={S.dateInput} />
              </div>
            )}
            <div style={S.field}>
              <label style={S.label}>{comecouAgora ? "QUANDO RECEBES O PRIMEIRO PAGAMENTO" : "DATA DO PRÓXIMO PAGAMENTO"}</label>
              <input type="date" value={proximoPagamento} min={hoje} onChange={e => setProximoPagamento(e.target.value)} style={S.dateInput} />
              {erroDatas && <div role="alert" style={{ fontSize: "0.8em", color: "#EF4444", marginTop: 6 }}>{erroDatas}</div>}
            </div>
            <label style={{ ...S.label, marginBottom: 10, display: "block" }}>PERCENTAGENS</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
              {CATS.map(c => (
                <div key={c.id} style={{ background: "#0A0A0A", border: `1px solid ${c.color}30`, borderRadius: 12, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 600, fontSize: "0.9em", color: "#DDD", display: "inline-flex", alignItems: "center", gap: 6 }}><Emo e={c.emoji} size={16} color={c.color} /> {c.label}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input type="number" min="0" max="100" value={pct[c.id]} aria-label={`Percentagem de ${c.label}`} onChange={e => handlePct(c.id, e.target.value)}
                      style={{ width: 52, background: "#111", border: `1px solid ${c.color}60`, borderRadius: 8, padding: "5px 8px", color: c.color, fontWeight: 800, fontFamily: "inherit", outline: "none", textAlign: "center", fontSize: "0.95em" }} />
                    <span style={{ color: "#8A8070" }}>%</span>
                  </span>
                </div>
              ))}
              <div style={{ textAlign: "center", fontSize: "0.82em", fontWeight: 700, color: totalPct === 100 ? "#22C55E" : "#EF4444" }}>
                {totalPct === 100 ? "100% — perfeito!" : `Total: ${totalPct}% (tem de ser 100%)`}
              </div>
            </div>
            {objectivos.length > 0 && (
              <button onClick={() => setApagarObjectivos(v => !v)} aria-pressed={apagarObjectivos}
                style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", background: apagarObjectivos ? "#1A0D0D" : "#0A0A0A", border: `1px solid ${apagarObjectivos ? "#EF4444" : "#222"}`, borderRadius: 12, padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", textAlign: "left", marginBottom: 18 }}>
                <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${apagarObjectivos ? "#EF4444" : "#444"}`, background: apagarObjectivos ? "#EF4444" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {apagarObjectivos && <Icone nome="check" size={14} color="#fff" sw={3} />}
                </div>
                <span style={{ fontSize: "0.85em", color: "#E8E0D0" }}>Apagar também os meus {objectivos.length} {objectivos.length === 1 ? "objectivo" : "objectivos"} (por omissão ficam)</span>
              </button>
            )}
            <button disabled={!configValida} onClick={() => setPasso("resumo")} style={{ ...S.btn, opacity: configValida ? 1 : 0.4 }}>Ver resumo</button>
          </>
        )}

        {passo === "resumo" && (
          <>
            <div style={card}>
              <div style={titulo}>NOVA CONFIGURAÇÃO</div>
              {[
                ["Rendimento mensal", fmtKz(sal)],
                ["Tipo de rendimento", variavel ? "Varia todos os meses" : "Fixo"],
                ...(comecouAgora ? [["Primeiro pagamento", fmtD(proximoPagamento)]] : [["Último pagamento", fmtD(recEfectiva)], ["Próximo pagamento", fmtD(proximoPagamento)]]),
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: "0.88em", marginBottom: 6 }}>
                  <span style={{ color: "#9F9582" }}>{k}</span><span style={{ color: "#F2EBDD", fontWeight: 700, textAlign: "right" }}>{v}</span>
                </div>
              ))}
              <div style={{ height: 1, background: "#1C1C1C", margin: "10px 0" }} />
              {CATS.map(c => (
                <div key={c.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: "0.88em", marginBottom: 6 }}>
                  <span style={{ color: c.color, display: "inline-flex", alignItems: "center", gap: 6 }}><Emo e={c.emoji} size={15} color={c.color} /> {c.label} · {numPct(c.id)}%</span>
                  <span style={{ color: "#F2EBDD", fontWeight: 700 }}>{fmtKz(sal * numPct(c.id) / 100)}</span>
                </div>
              ))}
            </div>
            <div style={{ ...card, borderColor: "#EF444450" }}>
              <div style={{ ...titulo, color: "#F87171" }}>VAI SER ELIMINADO</div>
              {linha(`${nDespesas} ${nDespesas === 1 ? "despesa" : "despesas"}`, false)}
              {linha(`${nEntradas} ${nEntradas === 1 ? "entrada extra" : "entradas extra"}`, false)}
              {linha(`${nPeriodos} ${nPeriodos === 1 ? "período fechado" : "períodos fechados"} e os saldos transportados`, false)}
              {objectivos.length > 0 && (apagarObjectivos ? linha(`${objectivos.length} ${objectivos.length === 1 ? "objectivo" : "objectivos"}`, false) : linha(`Os teus ${objectivos.length} ${objectivos.length === 1 ? "objectivo fica" : "objectivos ficam"}`, true))}
            </div>
            <button onClick={() => setPasso("confirmar")} style={S.btn}>Continuar</button>
            <button onClick={() => setPasso("config")} style={botaoSecundario}>Alterar a configuração</button>
          </>
        )}

        {passo === "confirmar" && (
          <>
            <div style={{ background: "#1A0D0D", border: "1px solid #EF444450", borderRadius: 16, padding: "16px", marginBottom: 16 }}>
              <div style={{ fontSize: "1em", fontWeight: 800, color: "#F87171", marginBottom: 8 }}>Última confirmação</div>
              <div style={{ fontSize: "0.88em", color: "#E8C8C0", lineHeight: 1.6 }}>
                Vais eliminar <strong>definitivamente</strong> {nDespesas} {nDespesas === 1 ? "despesa" : "despesas"}, {nEntradas} {nEntradas === 1 ? "entrada extra" : "entradas extra"} e {nPeriodos} {nPeriodos === 1 ? "período" : "períodos"} de histórico{apagarObjectivos && objectivos.length > 0 ? `, e os teus ${objectivos.length} ${objectivos.length === 1 ? "objectivo" : "objectivos"}` : ""}. Não é possível desfazer.{" "}A tua subscrição, o histórico de pagamentos, o código de convite, os convidados e as recompensas serão preservados.
              </div>
            </div>
            <div style={S.field}>
              <label style={S.label}>PARA CONFIRMAR, ESCREVE {FRASE_REINICIO}</label>
              <input type="text" value={frase} onChange={e => setFrase(e.target.value)} disabled={bloqueadoUI}
                autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
                placeholder={FRASE_REINICIO} aria-label={`Escreve ${FRASE_REINICIO} para confirmar`} style={S.input} />
            </div>
            {aviso && <div role="alert" style={{ color: "#EF4444", fontSize: "0.88em", lineHeight: 1.5, marginBottom: 12 }}>{aviso}</div>}
            <button disabled={!fraseOk || bloqueadoUI} onClick={executar}
              style={{ ...S.btn, background: "#EF4444", color: "#fff", opacity: fraseOk && !bloqueadoUI ? 1 : 0.4 }}>
              {aExecutar ? "A recomeçar…" : "Recomeçar agora"}
            </button>
            <button disabled={bloqueadoUI} onClick={onVoltar} style={{ ...botaoSecundario, opacity: bloqueadoUI ? 0.4 : 1 }}>Cancelar</button>
          </>
        )}
      </div>
    </div>
  );
}

// ── GUIAS E NOVIDADES ─────────────────────────────────────────────────────────
// Sistema central e versionado. Cada guia tem identificador, versão, título, descrição, passos e a
// funcionalidade a que se refere. O estado de visualização guarda-se em perfis.dados.guiasVisualizados
// ({ "<guia>": <versão vista> }); o servidor impede que uma gravação antiga o faça recuar.
// Para um guia novo ou revisto: acrescentar/alterar aqui; subir a "versao" volta a mostrá-lo uma vez.
//  • alvo: valor de data-guia do elemento real a destacar (se não existir no ecrã, o passo aparece sem destaque);
//  • ecra: ecrã onde o guia faz sentido (por omissão, o painel). O guia automático só aparece nesse ecrã;
//  • requer: funcionalidade que tem de estar disponível ("reinicio"): guias de funcionalidades indisponíveis não aparecem.
const GUIAS = [
  {
    id: "calculo-diario", versao: 1, funcionalidade: "limite-diario", ecra: "dashboard", requer: null,
    titulo: "Quanto podes gastar hoje",
    descricao: "Como calculamos o número do dia.",
    passos: [
      { titulo: "O número de hoje", alvo: "limite-diario",
        texto: "Este é o valor que podes gastar hoje sem comprometer o resto do período, até ao próximo pagamento." },
      { titulo: "Só o que é do dia-a-dia",
        texto: "O cálculo usa apenas o que tens disponível em Necessidades e Qualidade de Vida, dividido pelos dias que faltam até ao próximo pagamento." },
      { titulo: "O Investimento fica à parte",
        texto: "O dinheiro do Investimento não entra neste número. Continua a contar no teu saldo total, no histórico e nos gráficos." },
    ],
  },
  {
    // Só se abre à mão (Guias nas Definições): não interrompe ninguém ao entrar nos objectivos.
    id: "objectivos", versao: 2, funcionalidade: "objectivos", ecra: "goals", requer: null, semAuto: true,
    titulo: "Os teus objectivos",
    descricao: "Reserva mensal, valor acumulado e reforço adicional.",
    passos: [
      { titulo: "Reserva mensal",
        texto: "É o valor que separas todos os meses para o objectivo. Sai logo do dinheiro disponível da categoria do objectivo, mesmo que ainda não o tenhas posto de parte, e fica sempre nessa categoria." },
      { titulo: "Reforço adicional",
        texto: "É um valor extra que registas à mão, além da reserva mensal. Sai do dinheiro disponível no período em que o registas e só conta uma vez." },
      { titulo: "De que categoria sai",
        texto: "Ao registar um reforço, escolhes de que categoria pretendes retirar o valor: Necessidades, Qualidade de Vida ou Investimento. Aparece escolhida a categoria do objectivo, mas podes mudar. Vês o dinheiro disponível de cada categoria antes de guardar. O reforço sai só da categoria que escolheres; a reserva mensal fica na categoria do objectivo." },
      { titulo: "Valor acumulado",
        texto: "É o que já juntaste para o objectivo. Só o valor acumulado faz subir o progresso: a reserva mensal sozinha não conta, e cada reforço soma ao acumulado, seja qual for a categoria de onde saiu." },
      { titulo: "O que podes gastar",
        texto: "O dinheiro disponível da categoria já tem descontadas todas as reservas mensais e todos os reforços. O Investimento continua fora do valor que podes gastar hoje." },
    ],
  },
  {
    id: "reinicio-financeiro", versao: 2, funcionalidade: "reinicio-financeiro", ecra: null, requer: "reinicio",
    titulo: "Recomeçar vida financeira",
    descricao: "Como começar um novo planeamento, do zero.",
    passos: [
      { titulo: "Onde encontras", alvo: "nav-settings",
        texto: "Abre Definições. No grupo «O teu dinheiro» está a opção «Recomeçar vida financeira»." },
      { titulo: "Quando usar",
        texto: "Usa quando queres começar um planeamento novo, do zero. Se só mudaste o rendimento, as datas ou as percentagens, usa «Editar os meus dados»: o histórico mantém-se." },
      { titulo: "O que é eliminado",
        texto: "As despesas, as entradas extra, o histórico dos períodos e os saldos transportados. Os objectivos só são eliminados se escolheres." },
      { titulo: "O que fica",
        texto: "A tua conta, o PIN, a subscrição e o período experimental, o histórico de pagamentos, o teu código de convite, os convidados e as recompensas, os termos aceites, as preferências de notificações, as etiquetas e os guias já vistos." },
      { titulo: "Confirmação segura",
        texto: "Antes de apagar, mostramos um resumo e pedimos que escrevas RECOMEÇAR. Só dizemos que está feito depois de o servidor confirmar. Não é possível desfazer." },
    ],
  },
  {
    // Só aparece quando o servidor indica o pagamento por referência (modo bai_paga). Abre sozinho no ecrã de
    // pagamento (semAuto: nunca no painel) e fica sempre acessível em «Como pagar?» e nas Definições.
    id: "pagamento-referencia", versao: 5, funcionalidade: "pagamento-referencia", ecra: null, requer: "pagamentos", semAuto: true,
    titulo: "Como pagar por referência",
    descricao: "Do plano à confirmação, passo a passo.",
    passos: [
      { titulo: "1. Escolhe o plano", texto: "Escolhe entre o plano Mensal e o Anual. Os valores mostrados vêm sempre do servidor da Klaco." },
      { titulo: "2. Gera ou recupera a referência", texto: "Toca em «Gerar referência» uma só vez. Se já tiveres uma referência por pagar do mesmo plano, a Klaco mostra-a. Se escolheres o outro plano, a Klaco substitui automaticamente a referência anterior e apresenta a nova depois da confirmação do servidor." },
      { titulo: "3. Copia a entidade e a referência", texto: "Vês o plano, o valor a pagar, o beneficiário, a entidade e a referência. Usa os botões «Copiar» (a referência é um texto e os zeros do início contam). Só se pode copiar uma referência válida: paga, expirada, cancelada, falhada ou com validade por confirmar não se copia." },
      { titulo: "4. Faz o pagamento", texto: "Paga o valor exacto num canal que aceite pagamentos por referência, com a entidade e a referência que copiaste. A validade da referência aparece em letra pequena." },
      { titulo: "5. Aguarda a confirmação automática", texto: "Não precisas de enviar comprovativo. A Klaco verifica sozinha enquanto estás neste ecrã. Quando o pagamento for confirmado, aparece «Pagamento confirmado» com a nova validade e abres o Dashboard." },
      { titulo: "6. Se saíres do ecrã", texto: "Volta a abrir o pagamento: a referência por pagar aparece de novo, mesmo depois de actualizares ou reabrires a aplicação. Se escolheres outro plano, a Klaco trata da substituição automaticamente. Depois da mudança, utiliza apenas a nova referência." },
      { titulo: "Se falhar a ligação", texto: "Uma falha de ligação não quer dizer que não tens pagamento. Nesse caso mostramos «Consultar estado» e não geramos outra referência até o servidor confirmar." },
      { titulo: "7. Se a referência expirar", texto: "Passada a validade, a Klaco confirma primeiro com o servidor. Só depois de a referência ficar encerrada podes gerar uma nova. Não pagues uma referência expirada." },
      { titulo: "8. Precisas de ajuda?", texto: "Em Definições encontras os contactos do suporte da Klaco." },
    ],
  },
  {
    // Só se abre à mão (Definições → Notificações, ou Guias): disponível quando o servidor tem o Web Push disponível.
    id: "notificacoes", versao: 4, funcionalidade: "notificacoes", ecra: "settings", semAuto: true,
    titulo: "Como receber notificações",
    descricao: "Uma só opção: Activar notificações.",
    passos: [
      { titulo: "Um só toque",
        texto: "Em Definições, na secção Notificações, toca em «Activar notificações». Activamos os avisos no telemóvel e por e-mail de uma vez." },
      { titulo: "No telemóvel",
        texto: "O navegador vai perguntar se a Klaco pode enviar avisos: toca em «Permitir». Só pedimos isto quando tocas para activar." },
      { titulo: "No iPhone",
        texto: "No iPhone e no iPad, primeiro adiciona a Klaco ao ecrã principal: abre a Klaco no Safari, toca em Partilhar e depois em «Adicionar ao ecrã principal». Abre a Klaco por esse ícone e activa." },
      { titulo: "Se tocaste em «Não permitir»",
        texto: "O telemóvel deixa de perguntar. Para voltares a receber, abre as definições do site no navegador e permite as notificações da Klaco. Depois volta a Definições." },
      { titulo: "Por e-mail",
        texto: "O e-mail só fica disponível quando o teu endereço está verificado." },
      { titulo: "Se um canal não ficar activo",
        texto: "Se o telemóvel ou o e-mail não puderem ser activados, a Klaco diz-te qual e porquê. O outro canal fica activo." },
      { titulo: "Comunicações essenciais",
        texto: "Os avisos essenciais sobre a tua conta e a tua segurança não dependem desta opção." },
      { titulo: "Privacidade e como parar",
        texto: "Os avisos no telemóvel não mostram valores nem dados financeiros. Para parar, desliga «Activar notificações». As notificações dentro da Klaco (o sino) continuam a funcionar." },
    ],
  },
  {
    // Só aparece para quem já usa o código validado no servidor. Abre-se à mão (Guias, ou «Como funciona» no ecrã do código).
    id: "seguranca-pin", versao: 1, funcionalidade: "seguranca-pin", ecra: "settings", requer: "pin-seguro", semAuto: true,
    titulo: "O teu código de acesso",
    descricao: "Como funciona, como alterar e como recuperar.",
    passos: [
      { titulo: "Um código de 4 dígitos", texto: "O código protege a abertura da Klaco neste telemóvel. É validado no servidor da Klaco e não fica guardado no telemóvel nem nos teus dados." },
      { titulo: "Cinco tentativas", texto: "Tens cinco tentativas. Depois disso, o código fica bloqueado durante 15 minutos e vês a hora a partir da qual podes tentar de novo." },
      { titulo: "Alterar o código", texto: "Em Definições, toca em «Código de acesso». Enviamos um código de 8 dígitos para o e-mail da tua conta e depois escolhes o código novo, duas vezes." },
      { titulo: "Esqueci o código", texto: "No ecrã do código, toca em «Esqueci o meu código». O processo é o mesmo, por e-mail. A recuperação não é feita por SMS." },
      { titulo: "Impressão digital e rosto", texto: "Se já usas a impressão digital ou o rosto para abrir a Klaco, isso continua a funcionar como antes." },
    ],
  },
  {
    // Só aparece quando o servidor indica que a eliminação de conta está disponível. Abre-se à mão.
    id: "eliminacao-conta", versao: 1, funcionalidade: "eliminacao-conta", ecra: "settings", requer: "eliminacao", semAuto: true,
    titulo: "Eliminar a tua conta",
    descricao: "O que acontece e como é confirmado.",
    passos: [
      { titulo: "Onde está", texto: "Em Definições, «Eliminar conta». É diferente de «Recomeçar vida financeira», que só apaga o histórico e mantém a tua conta." },
      { titulo: "É definitivo", texto: "Depois de eliminada, perdes o acesso à Klaco e aos teus dados. Não é possível desfazer." },
      { titulo: "Subscrição e reembolso", texto: "Se tens uma subscrição activa, deixas de a poder usar. Não há reembolso automático." },
      { titulo: "Registos legais", texto: "Alguns registos podem ser conservados por obrigações legais." },
      { titulo: "Confirmação", texto: "Confirmas que percebes as consequências, damos-te um código por e-mail e só depois a conta é eliminada. Se a tua entrada não for recente, pedimos primeiro um código de confirmação de que és tu." },
      { titulo: "Se não houver confirmação", texto: "Só dizemos que a conta foi eliminada quando o servidor o confirma. Se não conseguirmos confirmar, não repitas: consulta o estado ou fala com o suporte." },
    ],
  },
  {
    id: "administracao", versao: 3, funcionalidade: "administracao", ecra: "admin", requer: "admin",
    titulo: "Guia do painel de administração",
    descricao: "Condições, pagamentos, convites e limites do painel.",
    passos: [
      { titulo: "Lista de utilizadores", texto: "Cada cartão mostra o nome, o contacto, a condição, o plano e a validade do acesso, quando existem. A condição vem do servidor: administrador, teste em curso, teste terminado, subscrição activa, acesso por recompensa, acesso expirado ou requer verificação." },
      { titulo: "Pagamento pendente não é uma condição", texto: "Um utilizador pode ter a subscrição activa e uma renovação por pagar. «Pagamento pendente» aparece à parte, como filtro e etiqueta." },
      { titulo: "Pesquisa, filtros e páginas", texto: "A pesquisa, os filtros e as páginas são feitos pelo servidor. Pesquisa por nome, e-mail ou telefone e usa «Mais» para ver mais resultados." },
      { titulo: "Consulta de um utilizador", texto: "Mostra a identificação, a condição, o plano e a validade, os pagamentos e as recompensas. «Consultar condição de acesso» é só uma consulta: não altera nada." },
      { titulo: "Pagamentos", texto: "Mostra o cliente, o valor, o plano, a origem, o estado e a data. Filtra por estado e origem. Os totais seguem os filtros escolhidos. A origem «Manual» aparece como «Histórico manual». Os pagamentos anteriores à integração aparecem como «Histórico anterior à integração»: não são assumidos como manuais." },
      { titulo: "Convites", texto: "Mostra o estado do programa, os convites, os convidados que pagaram e os meses em validação, disponíveis, utilizados e anulados. O valor bruto dos pagamentos não é lucro líquido." },
      { titulo: "Ocorrências", texto: "Só podes resolver ocorrências de anulação elegíveis, com um motivo de 10 a 1000 caracteres e depois de confirmares. As falhas técnicas ficam como tal." },
      { titulo: "Notificações", texto: "Monitorização mostra o estado do motor de notificações. Falhas lista os utilizadores com falhas e, quando o servidor permite, tem o botão «Reactivar», que pede confirmação. Auditoria mostra quem fez o quê e quando. Aqui não se liga nem desliga o motor." },
      { titulo: "O que o painel não faz", texto: "Não confirma pagamentos, não faz reembolsos, não atribui recompensas nem altera o acesso de ninguém." },
    ],
  },
];
// Um guia só aparece se a funcionalidade estiver disponível: reinício (servidor), pagamentos por referência
// (modo bai_paga), convites (programa disponível) e administração (is_admin confirmado).
// Também conforme a condição oficial do utilizador: administradores não vêem o guia de pagamento (não pagam) e quem «requer
// verificação» não vê o dos convites.
const guiasDisponiveis = ({ reinicioOk, pagamentosOk, convitesOk, admin, condicao, webPushOk, pinSeguroOk, eliminacaoOk }) => GUIAS.filter(g => !g.requer
  || (g.requer === "reinicio" && !!reinicioOk)
  || (g.requer === "pagamentos" && !!pagamentosOk && !admin && condicao !== "administrador")
  || (g.requer === "convites" && !!convitesOk && condicao !== "requer_verificacao")
  || (g.requer === "admin" && !!admin)
  || (g.requer === "web-push" && !!webPushOk)
  || (g.requer === "pin-seguro" && !!pinSeguroOk)
  || (g.requer === "eliminacao" && !!eliminacaoOk));
// Ordem nas Definições: acesso terminado → pagamento primeiro; acesso por recompensa → convites primeiro.
const ordenarGuias = (lista, condicao) => {
  const prio = (g) => (["trial_terminado", "acesso_expirado", "trial_activo", "subscricao_activa"].includes(condicao) && g.id === "pagamento-referencia") ? 0
    : (condicao === "acesso_recompensa" && g.id === "convites") ? 0 : 1;
  return [...lista].sort((a, b) => prio(a) - prio(b));
};
const guiaVisto = (visualizados, g) => (Number(visualizados && visualizados[g.id]) || 0) >= g.versao;

// Janela do guia: avançar, voltar, saltar, fechar e concluir. Destaca o elemento real indicado no passo.
// Fechar, saltar ou concluir contam como «visto» (cada guia aparece sozinho uma vez por utilizador e versão).
function GuiaPlayer({ guia, onFechar }) {
  const [passo, setPasso] = useState(0);
  const [caixa, setCaixa] = useState(null); // posição do elemento destacado (px da janela)
  const total = guia.passos.length;
  const p = guia.passos[passo];
  const ultimo = passo === total - 1;
  const botaoPrincipal = useRef(null);

  useEffect(() => {
    let vivo = true;
    const medir = () => {
      if (!vivo) return;
      const el = p.alvo ? document.querySelector(`[data-guia="${p.alvo}"]`) : null;
      if (!el) { setCaixa(null); return; }
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) { setCaixa(null); return; }
      setCaixa({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    try {
      const el = p.alvo ? document.querySelector(`[data-guia="${p.alvo}"]`) : null;
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "auto" });
    } catch (e) {}
    medir();
    const t1 = setTimeout(medir, 120), t2 = setTimeout(medir, 450);
    window.addEventListener("resize", medir);
    window.addEventListener("orientationchange", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      vivo = false; clearTimeout(t1); clearTimeout(t2);
      window.removeEventListener("resize", medir);
      window.removeEventListener("orientationchange", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [passo, p.alvo]);

  useEffect(() => { if (botaoPrincipal.current) { try { botaoPrincipal.current.focus({ preventScroll: true }); } catch (e) {} } }, [passo]);

  useEffect(() => {
    const aoTeclar = (e) => {
      if (e.key === "Escape") onFechar("fechado");
      else if (e.key === "ArrowRight") setPasso(i => Math.min(total - 1, i + 1));
      else if (e.key === "ArrowLeft") setPasso(i => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [total, onFechar]);

  const folga = 6;
  const noFundo = caixa && (caixa.top + caixa.height / 2) > (typeof window !== "undefined" ? window.innerHeight : 800) * 0.55;
  const posCartao = !caixa
    ? { top: "50%", transform: "translate(-50%, -50%)" }
    : noFundo
      ? { top: "calc(16px + env(safe-area-inset-top, 0px))", transform: "translateX(-50%)" }
      : { bottom: "calc(16px + env(safe-area-inset-bottom, 0px))", transform: "translateX(-50%)" };

  return (
    <div role="dialog" aria-modal="true" aria-label={guia.titulo} style={{ position: "fixed", inset: 0, zIndex: 1500 }}>
      {/* Fundo escuro; com destaque, o próprio elemento fica «aceso» através de uma sombra enorme à volta */}
      {caixa ? (
        <div aria-hidden="true" style={{ position: "fixed", top: caixa.top - folga, left: caixa.left - folga, width: caixa.width + folga * 2, height: caixa.height + folga * 2,
          borderRadius: 16, boxShadow: "0 0 0 9999px rgba(0,0,0,0.80)", border: "2px solid #F59E0B", pointerEvents: "none", transition: "all 0.2s ease" }} />
      ) : (
        <div aria-hidden="true" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.80)" }} />
      )}
      {/* Bloqueia toques no que está por baixo enquanto o guia está aberto */}
      <div aria-hidden="true" style={{ position: "fixed", inset: 0 }} />
      <div style={{ position: "fixed", left: "50%", width: "calc(100% - 32px)", maxWidth: 440, background: "#0F0F0F", border: "1px solid #2A2A2A", borderRadius: 20, padding: "20px 20px 16px", ...posCartao }}>
        <button onClick={() => onFechar("fechado")} aria-label="Fechar guia"
          style={{ position: "absolute", top: 10, right: 10, background: "transparent", border: "none", color: "#BDB3A0", cursor: "pointer", padding: 8, fontFamily: "inherit" }}>
          <Icone nome="x" size={18} />
        </button>
        <div style={{ fontSize: "0.72em", fontWeight: 700, letterSpacing: "0.09em", color: "#9F9582", marginBottom: 6 }}>{guia.titulo.toUpperCase()} · {passo + 1} DE {total}</div>
        <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#F2EBDD", marginBottom: 8, paddingRight: 28 }}>{p.titulo}</div>
        <p style={{ fontSize: "0.9em", color: "#C8C0B0", lineHeight: 1.6, marginBottom: 16 }}>{p.texto}</p>
        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 14 }} aria-hidden="true">
          {guia.passos.map((_, i) => <div key={i} style={{ width: i === passo ? 20 : 7, height: 7, borderRadius: 4, background: i === passo ? "#F59E0B" : "#333", transition: "all 0.2s" }} />)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!ultimo ? (
            <button onClick={() => onFechar("saltado")}
              style={{ background: "transparent", border: "none", color: "#BDB3A0", fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit", padding: "10px 6px" }}>Saltar</button>
          ) : <span style={{ width: 8 }} />}
          <span style={{ flex: 1 }} />
          {passo > 0 && (
            <button onClick={() => setPasso(i => Math.max(0, i - 1))}
              style={{ background: "transparent", border: "1px solid #2A2A2A", borderRadius: 12, padding: "11px 16px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit" }}>← Voltar</button>
          )}
          <button ref={botaoPrincipal} onClick={() => (ultimo ? onFechar("concluido") : setPasso(i => i + 1))}
            style={{ background: "#F59E0B", border: "none", borderRadius: 12, padding: "11px 20px", color: "#000", fontWeight: 800, fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit" }}>
            {ultimo ? "Concluir" : "Seguinte →"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Lista dos guias: permite voltar a ver qualquer guia disponível (Definições → Comunidade e ajuda → Perguntas frequentes).
// Vídeo explicativo «Como usar a KLACO»: o espaço fica pronto e só aparece quando houver um endereço oficial.
// Para activar: colocar aqui o endereço (https) do vídeo, ou do seu «embed» (YouTube/Vimeo), ou de um ficheiro .mp4. Vazio = não se mostra nada.
const VIDEO_EXPLICATIVO_URL = "";
function VideoExplicativo() {
  const url = VIDEO_EXPLICATIVO_URL;
  if (!/^https:\/\//.test(url)) return null;
  const ehFicheiro = /\.(mp4|webm)(\?|$)/i.test(url);
  return (
    <div style={{ background: "#101010", border: "1px solid #1C1C1C", borderRadius: 16, padding: "14px 16px", marginBottom: 12 }}>
      <div style={{ fontSize: "0.98em", fontWeight: 800, color: "#F2EBDD", marginBottom: 10 }}>Como usar a KLACO</div>
      <div style={{ position: "relative", width: "100%", paddingTop: "56.25%", borderRadius: 12, overflow: "hidden", background: "#000" }}>
        {ehFicheiro
          ? <video src={url} controls playsInline preload="metadata" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
          : <iframe src={url} title="Como usar a KLACO" allow="fullscreen; picture-in-picture" allowFullScreen loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />}
      </div>
    </div>
  );
}
// FAQ de convites (conteúdo oficial; ocupa o lugar do antigo guia «Convida e ganha meses» e da secção «Como ganhas meses»).
const FAQ_CONVITES = [
  "Cada amigo novo que se regista pelo teu link e faz o primeiro pagamento válido dá-te 1 mês.",
  "O mês fica primeiro em validação: só depois fica disponível.",
  "As renovações do mesmo amigo não dão novos meses.",
  "Os meses acumulam sem limite, não se trocam por dinheiro nem se passam para outra conta.",
  "São usados um de cada vez, quando o teu acesso válido terminar e não houver pagamento pendente.",
];

function GuiasScreen({
  guias,
  visualizados,
  onVer,
  onBack,
  mostrarFaqConvites = false
}) {
  const [faqAberta, setFaqAberta] = useState(false);
  const [guiasAbertos, setGuiasAbertos] = useState({});

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>
          ← Voltar
        </button>

        <div style={S.screenTitle}>
          Perguntas frequentes
        </div>

        <div style={{ width: 60 }} />
      </div>

      <div style={{ padding: "0 16px" }}>
        <VideoExplicativo />

        {mostrarFaqConvites && (
          <div
            style={{
              background: "#101010",
              border: "1px solid #1C1C1C",
              borderRadius: 16,
              padding: "14px 16px",
              marginBottom: 12
            }}
          >
            <button
              onClick={() => setFaqAberta(v => !v)}
              aria-expanded={faqAberta}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                background: "transparent",
                border: "none",
                padding: 0,
                cursor: "pointer",
                fontFamily: "inherit",
                textAlign: "left"
              }}
            >
              <span
                style={{
                  fontSize: "0.98em",
                  fontWeight: 800,
                  color: "#F2EBDD"
                }}
              >
                Como funcionam os convites?
              </span>

              <span
                aria-hidden="true"
                style={{
                  color: "#F59E0B",
                  fontWeight: 800,
                  fontSize: "1.3em"
                }}
              >
                {faqAberta ? "⌄" : "›"}
              </span>
            </button>

            {faqAberta && (
              <ul
                style={{
                  margin: "10px 0 0 18px",
                  fontSize: "0.84em",
                  color: "#BDB3A0",
                  lineHeight: 1.6
                }}
              >
                {FAQ_CONVITES.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {guias.map(g => {
          const visto = guiaVisto(visualizados, g);
          const aberto = !!guiasAbertos[g.id];

          return (
            <div
              key={g.id}
              style={{
                background: "#101010",
                border: "1px solid #1C1C1C",
                borderRadius: 16,
                padding: "14px 16px",
                marginBottom: 12
              }}
            >
              <button
                onClick={() =>
                  setGuiasAbertos(prev => ({
                    ...prev,
                    [g.id]: !prev[g.id]
                  }))
                }
                aria-expanded={aberto}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  background: "transparent",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  textAlign: "left"
                }}
              >
                <span
                  style={{
                    fontSize: "0.98em",
                    fontWeight: 800,
                    color: "#F2EBDD",
                    flex: 1
                  }}
                >
                  {g.titulo}
                </span>

                <span
                  style={{
                    fontSize: "0.68em",
                    fontWeight: 800,
                    letterSpacing: "0.06em",
                    padding: "3px 9px",
                    borderRadius: 20,
                    background: visto ? "#22C55E20" : "#F59E0B",
                    color: visto ? "#22C55E" : "#1A1203",
                    flexShrink: 0
                  }}
                >
                  {visto ? "VISTO" : "NOVO"}
                </span>

                <span
                  aria-hidden="true"
                  style={{
                    color: "#F59E0B",
                    fontWeight: 800,
                    fontSize: "1.3em",
                    flexShrink: 0
                  }}
                >
                  {aberto ? "⌄" : "›"}
                </span>
              </button>

              {aberto && (
                <div style={{ paddingTop: 12 }}>
                  <div
                    style={{
                      fontSize: "0.84em",
                      color: "#BDB3A0",
                      lineHeight: 1.45,
                      marginBottom: 12
                    }}
                  >
                    {g.descricao}
                  </div>

                  <button
                    onClick={() => onVer(g)}
                    style={{
                      background: "transparent",
                      border: "1px solid #F59E0B80",
                      borderRadius: 12,
                      padding: "10px 16px",
                      color: "#F59E0B",
                      fontWeight: 700,
                      fontSize: "0.88em",
                      cursor: "pointer",
                      fontFamily: "inherit"
                    }}
                  >
                    {visto ? "Ver de novo" : "Ver guia"}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}


// ── ADD EXPENSE (with smart suggestions + custom library) ─────────────────────
function AddExpenseScreen({ onSave, onBack, despesasAnteriores, saldoRestante, etiquetasCustom = {} }) {
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [valorDisplay, setValorDisplay] = useState("");
  const [categoria, setCategoria] = useState("necessidades");
  const [data, setData] = useState(todayStr());
  const [showSugg, setShowSugg] = useState(true);
  const [guardarEtiqueta, setGuardarEtiqueta] = useState(false);

  // Build suggestion list: pre-defined + custom saved labels + user's own past descriptions
  const pastNames = [...new Set(despesasAnteriores.map(d => d.descricao))];
  const catSugg = SUGESTOES[categoria] || [];
  const predefinedNames = catSugg.map(s => s.nome);
  // Etiquetas guardadas pelo utilizador nesta categoria (nas configurações ou ao gravar)
  const savedLabels = (etiquetasCustom[categoria] || [])
    .filter(n => !predefinedNames.includes(n))
    .map(n => ({ nome: n, emoji: "🏷️" }));
  const savedNames = savedLabels.map(s => s.nome);
  // User's past expenses in this category not already in predefined or saved
  const userCustom = pastNames
    .filter(n => despesasAnteriores.some(d => d.categoria === categoria && d.descricao === n))
    .filter(n => !predefinedNames.includes(n) && !savedNames.includes(n))
    .map(n => ({ nome: n, emoji: "📝" }));
  const allSugg = [...catSugg, ...savedLabels, ...userCustom];
  const filtered = descricao.trim()
    ? allSugg.filter(s => s.nome.toLowerCase().includes(descricao.toLowerCase()))
    : allSugg;

  // A descrição atual é nova (não está em sugestões nem guardada)?
  const descricaoNova = descricao.trim() &&
    !predefinedNames.some(n => n.toLowerCase() === descricao.trim().toLowerCase()) &&
    !savedNames.some(n => n.toLowerCase() === descricao.trim().toLowerCase());

  const cat = CATS.find(c => c.id === categoria);
  const v = parseFloat(valor) || 0;
  const sobraAposEsta = saldoRestante - v;

  const pickSugg = (s) => {
    setDescricao(s.nome);
    setShowSugg(false);
  };

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Novo registo</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>

        {/* Category selector FIRST — so suggestions are contextual */}
        <div style={S.field}>
          <label style={S.label}>CATEGORIA</label>
          <div style={{ display: "flex", gap: 8 }}>
            {CATS.map(c => (
              <button key={c.id} onClick={() => { setCategoria(c.id); setShowSugg(true); }}
                style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                  background: categoria === c.id ? `${c.color}18` : "#0F0F0F",
                  border: `1px solid ${categoria === c.id ? c.color : "#1E1E1E"}`,
                  borderRadius: 12, padding: "10px 6px", cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s" }}>
                <Emo e={c.emoji} size={24} color={c.color} />
                <span style={{ fontSize: "0.68em", fontWeight: 700, color: categoria === c.id ? c.color : "#8A8070", textAlign: "center", lineHeight: 1.2 }}>{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Description with suggestions */}
        <div style={S.field}>
          <label style={S.label}>O QUE FOI?</label>
          <input value={descricao}
            onChange={e => { setDescricao(e.target.value); setShowSugg(true); }}
            onFocus={() => setShowSugg(true)}
            placeholder="Escreve ou escolhe abaixo..."
            style={S.input} />

          {/* Suggestions grid */}
          {showSugg && filtered.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: "0.68em", color: "#9F9582", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 6 }}>
                {descricao ? "SUGESTÕES" : `COMUNS EM ${cat?.label?.toUpperCase()}`}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {filtered.map((s, i) => (
                  <button key={i} onClick={() => pickSugg(s)}
                    style={{ display: "flex", alignItems: "center", gap: 5,
                      background: descricao === s.nome ? `${cat?.color}20` : "#111",
                      border: `1px solid ${descricao === s.nome ? cat?.color : "#222"}`,
                      borderRadius: 20, padding: "6px 12px", cursor: "pointer",
                      fontFamily: "inherit", fontSize: "0.8em",
                      color: descricao === s.nome ? cat?.color : "#A09880",
                      transition: "all 0.15s" }}>
                    <Emo e={s.emoji} size={15} color="currentColor" />
                    <span>{s.nome}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Value */}
        <div style={S.field}>
          <label style={S.label}>VALOR (Kz)</label>
          <div style={{ position: "relative" }}>
            <span style={S.inputPrefix}>Kz</span>
            <input
              type="text"
              inputMode="decimal"
              value={valorDisplay}
              onChange={e => {
                const { valor: nv, display } = parseValorInput(e.target.value);
                setValor(nv ? String(nv) : "");
                setValorDisplay(display);
              }}
              placeholder="0"
              style={{ ...S.input, paddingLeft: 44 }}
            />
          </div>
          {v > 0 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78em", marginBottom: 4 }}>
                <span style={{ color: "#8A8070" }}>Estás a gastar:</span>
                <span style={{ fontWeight: 700, color: "#F59E0B" }}>{fmtKz(v)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78em" }}>
                <span style={{ color: "#8A8070" }}>Saldo após esta despesa:</span>
                <span style={{ fontWeight: 700, color: sobraAposEsta >= 0 ? "#22C55E" : "#EF4444" }}>
                  {fmtKz(sobraAposEsta)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Date */}
        <div style={S.field}>
          <label style={S.label}>DATA</label>
          <input type="date" value={data} onChange={e => setData(e.target.value)} style={S.dateInput} />
        </div>

        {/* Guardar como etiqueta — só se a descrição for nova */}
        {descricaoNova && (
          <button onClick={() => setGuardarEtiqueta(v => !v)}
            style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", background: guardarEtiqueta ? "#F59E0B15" : "#0A0A0A", border: `1px solid ${guardarEtiqueta ? "#F59E0B" : "#1E1E1E"}`, borderRadius: 12, padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", marginBottom: 16, textAlign: "left" }}>
            <div style={{ width: 20, height: 20, borderRadius: 5, border: `2px solid ${guardarEtiqueta ? "#F59E0B" : "#444"}`, background: guardarEtiqueta ? "#F59E0B" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {guardarEtiqueta && <Icone nome="check" size={12} color="#000" sw={3.2} />}
            </div>
            <span style={{ fontSize: "0.85em", color: "#C8C0B0", display: "inline-flex", alignItems: "center", gap: 6 }}><Icone nome="tag" size={15} /> Guardar "{descricao.trim()}" para a próxima vez</span>
          </button>
        )}

        <button
          disabled={!descricao || !valor || v <= 0}
          onClick={() => onSave({ id: Date.now(), descricao: descricao.trim(), valor: v, categoria, data }, guardarEtiqueta && descricaoNova)}
          style={{ ...S.btn, opacity: descricao && v > 0 ? 1 : 0.4 }}>
          Guardar registo
        </button>
      </div>
    </div>
  );
}

// ── GOALS SCREEN ─────────────────────────────────────────────────────────────
function GoalsScreen({ state, onBack, onSaveGoal, onDeleteGoal, onAddToGoal, onUpdateGoal }) {
  const { objectivos = [] } = state;
  const fin = calcularFinancas(state);
  const [showForm, setShowForm] = useState(false);
  const [nome, setNome] = useState("");
  const [nomeDisplay, setNomeDisplay] = useState("");
  const [valorAlvo, setValorAlvo] = useState("");
  const [valorAlvoDisplay, setValorAlvoDisplay] = useState("");
  const [poupancaMensal, setPoupancaMensal] = useState("");
  const [poupancaMensalDisplay, setPoupancaMensalDisplay] = useState("");
  const [categoria, setCategoria] = useState("investimento");
  const [emoji, setEmoji] = useState("🎯");
  const [addandoId, setAddandoId] = useState(null);      // objetivo a receber poupança
  const [valorAdd, setValorAdd] = useState("");
  const [valorAddDisplay, setValorAddDisplay] = useState("");
  const [aEnviarReforco, setAEnviarReforco] = useState(false);
  const [erroReforco, setErroReforco] = useState(null);
  const [reforcoInfo, setReforcoInfo] = useState(false);   // a mensagem é informativa (ex.: reforço anterior resolvido), não um erro
  const [catOrigem, setCatOrigem] = useState(null);        // categoria de onde sai o reforço (inicia na do objectivo)
  const [editandoId, setEditandoId] = useState(null);    // objetivo em edição (null = criar novo)
  const [acumulacaoAuto, setAcumulacaoAuto] = useState(false); // acumula a poupança mensal sozinho
  const [acumuladoEdit, setAcumuladoEdit] = useState("");
  const [acumuladoEditDisplay, setAcumuladoEditDisplay] = useState("");

  const abrirEdicao = (obj) => {
    setEditandoId(obj.id);
    setNome(obj.nome);
    setEmoji(obj.emoji);
    setValorAlvo(String(obj.valorAlvo));
    setValorAlvoDisplay(String(obj.valorAlvo).replace(/\B(?=(\d{3})+(?!\d))/g, "."));
    setPoupancaMensal(String(obj.poupancaMensal));
    setPoupancaMensalDisplay(String(obj.poupancaMensal).replace(/\B(?=(\d{3})+(?!\d))/g, "."));
    setCategoria(obj.categoria);
    setAcumulacaoAuto(!!obj.acumulacaoAuto);
    setAcumuladoEdit(String(obj.acumulado || 0));
    setAcumuladoEditDisplay(String(obj.acumulado || 0).replace(/\B(?=(\d{3})+(?!\d))/g, "."));
    setShowForm(true);
  };

  const limparForm = () => {
    setShowForm(false); setEditandoId(null);
    setNome(""); setValorAlvo(""); setValorAlvoDisplay("");
    setPoupancaMensal(""); setPoupancaMensalDisplay(""); setEmoji("🎯");
    setAcumulacaoAuto(false);
    setAcumuladoEdit(""); setAcumuladoEditDisplay("");
  };

  const EMOJIS = ["🎯","🚗","🏠","✈️","📱","💍","🎓","💼","🏖️","🛒","💊","🎁"];
  const SUGESTOES_OBJ_FIXAS = [
    { nome: "Fundo de emergência", emoji: "🏥" },
    { nome: "Viagem", emoji: "✈️" },
    { nome: "Comprar carro", emoji: "🚗" },
    { nome: "Casa", emoji: "🏠" },
    { nome: "Estudos", emoji: "🎓" },
    { nome: "Casamento", emoji: "💍" },
    { nome: "Telemóvel", emoji: "📱" },
  ];
  // Junta as sugestões fixas com as que o utilizador já criou (ex: "Aniversário"),
  // sem repetir. Assim as sugestões próprias ficam guardadas e reaparecem.
  const nomesGuardados = state.sugestoesObjGuardadas || [];
  const SUGESTOES_OBJ = [
    ...nomesGuardados.filter(g => !SUGESTOES_OBJ_FIXAS.some(f => f.nome.toLowerCase() === g.nome.toLowerCase())),
    ...SUGESTOES_OBJ_FIXAS,
  ];

  const handleNumInput = (raw, setSt, setDisp) => {
    const { valor, display } = parseValorInput(raw);
    setSt(valor ? String(valor) : "");
    setDisp(display);
  };

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Os meus objectivos</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px 32px" }}>

        {/* Existing goals */}
        {objectivos.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
            {objectivos.map(obj => {
              const cat = CATS.find(c => c.id === obj.categoria);
              // Saldo da categoria: o do dashboard (todas as reservas mensais e reforços dos objectivos da categoria).
              const dispCat = fin.cats[obj.categoria] ? fin.cats[obj.categoria].disponivel : 0;
              const reforcoObj = numSeguro(fin.reforcosObjectivo[obj.id]);
              // Reforços adicionais deste objectivo no período, por categoria de origem (a reserva mensal fica na categoria do objectivo).
              const reforcosPorCat = {};
              if (!fin.aguardaPrimeiroPagamento) movimentosReforcoPeriodo(state).forEach(m => {
                const idMov = m.objectivo_id !== undefined ? m.objectivo_id : (m.objetivo_id !== undefined ? m.objetivo_id : m.objectivoId);
                if (idMov !== undefined && idMov !== null && String(idMov) === String(obj.id)) reforcosPorCat[m.categoria] = (reforcosPorCat[m.categoria] || 0) + m.valor;
              });
              const catsReforco = CATS.filter(c => numSeguro(reforcosPorCat[c.id]) > 0);
              const origensDiferentes = catsReforco.length > 1 || catsReforco.some(c => c.id !== obj.categoria);
              const catSel = IDS_CATS.includes(catOrigem) ? catOrigem : obj.categoria;
              const pctConcluido = Math.min(100, (obj.acumulado / obj.valorAlvo) * 100);
              const mesesRestantes = obj.poupancaMensal > 0
                ? Math.ceil((obj.valorAlvo - obj.acumulado) / obj.poupancaMensal)
                : null;

              return (
                <div key={obj.id} style={{ background: "#0F0F0F", border: `1px solid ${cat?.color}30`, borderRadius: 16, padding: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <Emo e={obj.emoji} size={30} color="#F59E0B" fallback="target" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.95em", color: "#DDD" }}>{obj.nome}</div>
                        <div style={{ fontSize: "0.72em", color: "#8A8070", marginTop: 2 }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Emo e={cat?.emoji} size={14} color={cat?.color} /> {cat?.label}</span>
                          {obj.acumulacaoAuto && <span style={{ color: "#22C55E", marginLeft: 6 }}>· <Icone nome="refresh" size={13} style={{ marginRight: 4 }} />Automático</span>}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <button onClick={() => abrirEdicao(obj)}
                        style={{ background: "transparent", border: "none", color: "#8A8070", cursor: "pointer", fontSize: "0.95em", padding: "4px 6px" }}><Icone nome="pencil" size={16} /></button>
                      <button onClick={() => onDeleteGoal(obj.id)}
                        style={{ background: "transparent", border: "none", color: "#333", cursor: "pointer", fontSize: "1em", padding: "4px 6px" }}><Icone nome="x" size={20} /></button>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72em", color: "#8A8070", marginBottom: 6 }}>
                      <span>Acumulado: <strong style={{ color: cat?.color }}>{fmtKz(obj.acumulado)}</strong></span>
                      <span>Alvo: <strong style={{ color: "#DDD" }}>{fmtKz(obj.valorAlvo)}</strong></span>
                    </div>
                    {/* Circle progress */}
                    <div style={{ position: "relative", height: 8, background: "#1A1A1A", borderRadius: 4, overflow: "hidden" }}>
                      <div style={{ position: "absolute", left: 0, top: 0, height: "100%", width: `${pctConcluido}%`, background: cat?.color, borderRadius: 4, transition: "width 0.5s" }} />
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7em", marginTop: 4 }}>
                      <span style={{ color: cat?.color, fontWeight: 700 }}>{String(Math.round(pctConcluido * 10) / 10).replace(".", ",")}% concluído</span>
                      {mesesRestantes && <span style={{ color: "#8A8070" }}>~{mesesRestantes} meses para atingir</span>}
                    </div>
                  </div>

                  {/* Monthly impact */}
                  <div style={{ background: "#0A0A0A", borderRadius: 10, padding: "10px 12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75em" }}>
                      <span style={{ color: "#8A8070" }}>Reserva mensal · {cat?.label}</span>
                      <span style={{ color: "#F59E0B", fontWeight: 700 }}>-{fmtKz(obj.poupancaMensal)}</span>
                    </div>
                    {reforcoObj > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75em", marginTop: 6 }}>
                        <span style={{ color: "#8A8070" }}>Reforços adicionais neste período</span>
                        <span style={{ color: "#F59E0B", fontWeight: 700 }}>-{fmtKz(reforcoObj)}</span>
                      </div>
                    )}
                    {reforcoObj > 0 && origensDiferentes && catsReforco.map(c => (
                      <div key={c.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72em", marginTop: 4, paddingLeft: 10 }}>
                        <span style={{ color: "#8A8070" }}>de {c.label}</span>
                        <span style={{ color: c.color, fontWeight: 700 }}>-{fmtKz(reforcosPorCat[c.id])}</span>
                      </div>
                    ))}
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75em", marginTop: 6 }}>
                      <span style={{ color: "#8A8070" }}>Disponível restante em {cat?.label}</span>
                      <span style={{ fontWeight: 700, color: dispCat >= 0 ? "#22C55E" : "#EF4444" }}>{fmtKz(Math.max(0, dispCat))}</span>
                    </div>
                  </div>

                  {/* Registar poupança neste objectivo */}
                  {pctConcluido < 100 && (
                    addandoId === obj.id ? (
                      <>
                      <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                        <input
                          autoFocus
                          inputMode="numeric"
                          value={valorAddDisplay}
                          disabled={aEnviarReforco}
                          onChange={(e) => handleNumInput(e.target.value, setValorAdd, setValorAddDisplay)}
                          placeholder="Quanto puseste de parte?"
                          style={{ flex: 1, minWidth: 0, background: "#0A0A0A", border: "1px solid #2A2A2A", borderRadius: 10, padding: "10px 12px", color: "#DDD", fontSize: "0.85em", fontFamily: "inherit" }}
                        />
                        <button
                          disabled={!valorAdd || aEnviarReforco}
                          onClick={async () => {
                            if (aEnviarReforco) return;
                            setAEnviarReforco(true); setErroReforco(null); setReforcoInfo(false);
                            const r = await onAddToGoal(obj.id, parseInt(valorAdd), catSel);
                            setAEnviarReforco(false);
                            if (r && r.duplicado) return;
                            if (r && r.ok) { setAddandoId(null); setValorAdd(""); setValorAddDisplay(""); setCatOrigem(null); }
                            else { setErroReforco((r && r.mensagem) || "Não foi possível registar o reforço."); setReforcoInfo(!!(r && r.info)); }
                          }}
                          style={{ background: cat?.color, border: "none", borderRadius: 10, padding: "10px 14px", color: "#000", fontWeight: 700, fontSize: "0.82em", cursor: "pointer", fontFamily: "inherit", opacity: valorAdd && !aEnviarReforco ? 1 : 0.4 }}>
                          {aEnviarReforco ? "A guardar…" : "Guardar"}
                        </button>
                        <button
                          disabled={aEnviarReforco}
                          onClick={() => { setAddandoId(null); setValorAdd(""); setValorAddDisplay(""); setErroReforco(null); setReforcoInfo(false); setCatOrigem(null); }}
                          style={{ background: "transparent", border: "1px solid #222", borderRadius: 10, padding: "10px 12px", color: "#8A8070", cursor: "pointer", fontFamily: "inherit", fontSize: "0.82em" }}><Icone nome="x" size={20} /></button>
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <div style={{ fontSize: "0.76em", color: "#A09880", fontWeight: 600, marginBottom: 6 }}>De que categoria pretendes retirar o valor?</div>
                        <div role="radiogroup" aria-label="Categoria de origem do reforço" style={{ display: "flex", gap: 6 }}>
                          {CATS.map(c => {
                            const sel = catSel === c.id;
                            const dispC = fin.cats[c.id] ? fin.cats[c.id].disponivel : 0;
                            return (
                              <button key={c.id} type="button" role="radio" aria-checked={sel} disabled={aEnviarReforco}
                                onClick={() => setCatOrigem(c.id)}
                                style={{ flex: "1 1 0", minWidth: 0, background: sel ? `${c.color}20` : "#0A0A0A", border: `1px solid ${sel ? c.color : "#2A2A2A"}`, borderRadius: 10, padding: "8px 4px", cursor: aEnviarReforco ? "default" : "pointer", fontFamily: "inherit", textAlign: "center", opacity: aEnviarReforco ? 0.6 : 1 }}>
                                <div style={{ fontSize: "0.72em", fontWeight: 700, color: sel ? c.color : "#C8C0B0", lineHeight: 1.2, overflowWrap: "anywhere" }}>{c.label}</div>
                                <div style={{ fontSize: "0.62em", color: "#8A8070", marginTop: 4 }}>Disponível</div>
                                <div style={{ fontSize: "0.68em", fontWeight: 700, color: dispC >= 0 ? "#DDD" : "#EF4444", marginTop: 1, overflowWrap: "anywhere" }}>{fmtKz(Math.max(0, dispC))}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {erroReforco && <div role="alert" style={{ fontSize: "0.78em", color: reforcoInfo ? "#F59E0B" : "#EF4444", marginTop: 6, lineHeight: 1.4 }}>{erroReforco}</div>}
                      </>
                    ) : (
                      <button
                        onClick={() => { setErroReforco(null); setReforcoInfo(false); setCatOrigem(obj.categoria); setAddandoId(obj.id); }}
                        style={{ width: "100%", marginTop: 10, background: `${cat?.color}18`, border: `1px solid ${cat?.color}55`, borderRadius: 10, padding: "10px", color: cat?.color, fontWeight: 700, fontSize: "0.82em", cursor: "pointer", fontFamily: "inherit" }}>
                        + Registar poupança
                      </button>
                    )
                  )}
                  {pctConcluido >= 100 && (
                    <div style={{ marginTop: 10, textAlign: "center", fontSize: "0.82em", color: "#22C55E", fontWeight: 700 }}>
                      <Icone nome="award" size={16} style={{ marginRight: 6 }} />Objectivo atingido!
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add goal form */}
        {!showForm ? (
          <button onClick={() => { limparForm(); setShowForm(true); }}
            style={{ width: "100%", background: "#0F0F0F", border: "1px dashed #2A2A2A", borderRadius: 14, padding: "16px", color: "#F59E0B", fontWeight: 700, fontSize: "0.92em", cursor: "pointer", fontFamily: "inherit" }}>
            + Adicionar objectivo
          </button>
        ) : (
          <div style={{ background: "#0F0F0F", border: "1px solid #1A1A1A", borderRadius: 16, padding: "18px" }}>
            <div style={{ fontWeight: 700, color: "#DDD", marginBottom: 16, fontSize: "0.95em" }}>{editandoId ? "Editar objectivo" : "Novo objectivo"}</div>

            <div style={S.field}>
              <label style={S.label}>SUGESTÕES</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {SUGESTOES_OBJ.map(s => (
                  <button key={s.nome} onClick={() => { setNome(s.nome); setEmoji(s.emoji); }}
                    style={{ display: "flex", alignItems: "center", gap: 5, background: nome === s.nome ? "#F59E0B20" : "#111", border: `1px solid ${nome === s.nome ? "#F59E0B" : "#222"}`, borderRadius: 20, padding: "7px 12px", cursor: "pointer", fontFamily: "inherit" }}>
                    <Emo e={s.emoji} size={16} color="#F59E0B" fallback="target" />
                    <span style={{ fontSize: "0.78em", color: nome === s.nome ? "#F59E0B" : "#C8C0B0", fontWeight: 600 }}>{s.nome}</span>
                  </button>
                ))}
              </div>
            </div>

            <div style={S.field}>
              <label style={S.label}>NOME DO OBJECTIVO</label>
              <input value={nome} onChange={e => setNome(e.target.value)}
                placeholder="ex: Comprar carro, Viagem, Fundo de emergência"
                style={S.input} />
            </div>

            <div style={S.field}>
              <label style={S.label}>VALOR ALVO (Kz)</label>
              <div style={{ position: "relative" }}>
                <span style={S.inputPrefix}>Kz</span>
                <input type="text" inputMode="numeric" value={valorAlvoDisplay}
                  onChange={e => handleNumInput(e.target.value, setValorAlvo, setValorAlvoDisplay)}
                  placeholder="0" style={{ ...S.input, paddingLeft: 44 }} />
              </div>
            </div>

            <div style={S.field}>
              <label style={S.label}>QUANTO GUARDAR POR MÊS (Kz)</label>
              <div style={{ position: "relative" }}>
                <span style={S.inputPrefix}>Kz</span>
                <input type="text" inputMode="numeric" value={poupancaMensalDisplay}
                  onChange={e => handleNumInput(e.target.value, setPoupancaMensal, setPoupancaMensalDisplay)}
                  placeholder="0" style={{ ...S.input, paddingLeft: 44 }} />
              </div>
              {poupancaMensal && valorAlvo && (
                <div style={{ fontSize: "0.75em", color: "#F59E0B", marginTop: 6 }}>
                  ≈ {Math.ceil(parseInt(valorAlvo) / parseInt(poupancaMensal))} meses para atingir o objectivo
                </div>
              )}
            </div>

            <div style={S.field}>
              <label style={S.label}>CATEGORIA DE ONDE SAI</label>
              <div style={{ display: "flex", gap: 8 }}>
                {CATS.map(c => (
                  <button key={c.id} onClick={() => setCategoria(c.id)}
                    style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: categoria === c.id ? `${c.color}18` : "#0A0A0A", border: `1px solid ${categoria === c.id ? c.color : "#1E1E1E"}`, borderRadius: 10, padding: "8px 4px", cursor: "pointer", fontFamily: "inherit" }}>
                    <Emo e={c.emoji} size={22} color={c.color} />
                    <span style={{ fontSize: "0.62em", fontWeight: 700, color: categoria === c.id ? c.color : "#8A8070", textAlign: "center" }}>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Já acumulado — só na edição, para corrigir enganos */}
            {editandoId && (
              <div style={S.field}>
                <label style={S.label}>JÁ ACUMULADO (Kz)</label>
                <div style={{ position: "relative" }}>
                  <span style={S.inputPrefix}>Kz</span>
                  <input type="text" inputMode="numeric" value={acumuladoEditDisplay}
                    onChange={e => handleNumInput(e.target.value, setAcumuladoEdit, setAcumuladoEditDisplay)}
                    placeholder="0" style={{ ...S.input, paddingLeft: 44 }} />
                </div>
                <div style={{ fontSize: "0.72em", color: "#8A8070", marginTop: 6 }}>
                  Corrige aqui se te enganaste no valor guardado.
                </div>
              </div>
            )}

            {/* Acumulação automática */}
            <button onClick={() => setAcumulacaoAuto(v => !v)}
              style={{ display: "flex", alignItems: "flex-start", gap: 10, width: "100%", background: acumulacaoAuto ? "#22C55E15" : "#0A0A0A", border: `1px solid ${acumulacaoAuto ? "#22C55E" : "#1E1E1E"}`, borderRadius: 12, padding: "13px 14px", cursor: "pointer", fontFamily: "inherit", marginBottom: 16, textAlign: "left" }}>
              <div style={{ width: 20, height: 20, borderRadius: 5, border: `2px solid ${acumulacaoAuto ? "#22C55E" : "#444"}`, background: acumulacaoAuto ? "#22C55E" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                {acumulacaoAuto && <Icone nome="check" size={12} color="#000" sw={3.2} />}
              </div>
              <div>
                <div style={{ fontSize: "0.85em", fontWeight: 700, color: "#DDD" }}>Acumular automaticamente</div>
                <div style={{ fontSize: "0.72em", color: "#8A8070", marginTop: 2, lineHeight: 1.4 }}>A cada novo salário, somamos sozinhos a poupança mensal a este objectivo. Podes sempre ajustar à mão.</div>
              </div>
            </button>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={limparForm}
                style={{ flex: 1, background: "transparent", border: "1px solid #222", borderRadius: 12, padding: "13px", color: "#8A8070", cursor: "pointer", fontFamily: "inherit" }}>
                Cancelar
              </button>
              <button
                disabled={!nome || !valorAlvo || !poupancaMensal}
                onClick={() => {
                  const dados = { nome, emoji, valorAlvo: parseInt(valorAlvo), poupancaMensal: parseInt(poupancaMensal), categoria, acumulacaoAuto };
                  if (editandoId) {
                    onUpdateGoal(editandoId, { ...dados, acumulado: parseInt(acumuladoEdit) || 0 });
                  } else {
                    onSaveGoal({ id: Date.now(), ...dados, acumulado: 0 });
                  }
                  limparForm();
                }}
                style={{ flex: 2, background: "#F59E0B", border: "none", borderRadius: 12, padding: "13px", color: "#000", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", opacity: nome && valorAlvo && poupancaMensal ? 1 : 0.4 }}>
                {editandoId ? "Guardar alterações" : "Guardar objectivo"}
              </button>
            </div>
          </div>
        )}

        {objectivos.length === 0 && !showForm && (
          <div style={{ textAlign: "center", padding: "32px 16px", color: "#333" }}>
            <div style={{ marginBottom: 10 }}><Icone nome="target" size={44} color="#F59E0B" /></div>
            <div style={{ fontSize: "0.85em", color: "#8A8070" }}>Define um objectivo e vê quanto tempo demoras a atingi-lo.</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── CHARTS SCREEN ────────────────────────────────────────────────────────────
function ChartsScreen({ state, onBack }) {
  const { historicoPeriodos = [] } = state;
  const fin = calcularFinancas(state);
  const despesas = fin.despesasCiclo;   // só o ciclo em curso; os anteriores estão no histórico
  const orcamentoTotal = IDS_CATS.reduce((t, c) => t + fin.cats[c].orcamento, 0);
  const totalGasto = despesas.reduce((s, d) => s + numSeguro(d.valor), 0);
  const saldo = fin.saldoReal;          // o mesmo saldo real do dashboard

  // Por categoria, só o período em curso: gastos do ciclo + poupança dos objectivos reservada neste
  // período (a mesma conta do dashboard). O acumulado total dos objectivos é de vários períodos e
  // não se compara com o orçamento de um só.
  const catTotals = CATS.map(c => ({
    ...c,
    gasto: fin.cats[c.id].gasto + fin.cats[c.id].comprometido,
    orcamento: fin.cats[c.id].orcamento,
  }));

  // ── PADRÕES DE COMPORTAMENTO (cálculo simples sobre os dados existentes) ──
  const insights = [];
  if (despesas.length > 0) {
    // 1. Categoria onde gastas mais
    const catMais = [...catTotals].filter(c => c.gasto > 0).sort((a, b) => b.gasto - a.gasto)[0];
    if (catMais) {
      insights.push({
        emoji: catMais.emoji,
        texto: `Gastas mais em ${catMais.label}`,
        detalhe: `${fmtKz(catMais.gasto)} — ${totalGasto > 0 ? ((catMais.gasto / totalGasto) * 100).toFixed(0) : 0}% de tudo o que gastaste`,
        cor: catMais.color,
      });
    }

    // 2. Dia da semana em que gastas mais
    const diasNomes = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
    const porDia = {};
    despesas.forEach(d => {
      if (d.data) {
        const dia = new Date(d.data).getDay();
        porDia[dia] = (porDia[dia] || 0) + d.valor;
      }
    });
    const diaTop = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
    if (diaTop) {
      insights.push({
        emoji: "📅",
        texto: `${diasNomes[diaTop[0]]} é o teu dia de maior gasto`,
        detalhe: `Em média sai mais dinheiro neste dia da semana`,
        cor: "#F59E0B",
      });
    }

    // 3. Média de gasto por dia
    const diasComGasto = new Set(despesas.filter(d => d.data).map(d => new Date(d.data).toDateString())).size || 1;
    const mediaDia = totalGasto / diasComGasto;
    insights.push({
      emoji: "📊",
      texto: `Gastas em média ${fmtKz(mediaDia)} por dia`,
      detalhe: `Com base nos dias em que registaste gastos`,
      cor: "#22C55E",
    });

    // 4. Comparação com o período anterior
    if (historicoPeriodos.length > 0) {
      const anterior = historicoPeriodos[historicoPeriodos.length - 1];
      if (anterior && typeof anterior.totalGasto === "number") {
        const dif = totalGasto - anterior.totalGasto;
        const pctDif = anterior.totalGasto > 0 ? Math.abs((dif / anterior.totalGasto) * 100).toFixed(0) : 0;
        insights.push({
          emoji: dif <= 0 ? "📉" : "📈",
          texto: dif <= 0 ? `Gastaste menos que no período anterior` : `Gastaste mais que no período anterior`,
          detalhe: `${dif <= 0 ? "-" : "+"}${pctDif}% face ao período passado (${fmtKz(Math.abs(dif))})`,
          cor: dif <= 0 ? "#22C55E" : "#EF4444",
        });
      }
    }

    // 5. Alerta de orçamento por categoria (a que está mais perto de estourar)
    const perto = [...catTotals].filter(c => c.orcamento > 0).map(c => ({ ...c, uso: (c.gasto / c.orcamento) * 100 })).sort((a, b) => b.uso - a.uso)[0];
    if (perto && perto.uso >= 70) {
      insights.push({
        emoji: perto.uso >= 100 ? "🔴" : "⚠️",
        texto: perto.uso >= 100 ? `Já passaste o orçamento de ${perto.label}` : `Estás perto do limite em ${perto.label}`,
        detalhe: `Já usaste ${perto.uso.toFixed(0)}% do que reservaste para ${perto.label}`,
        cor: perto.uso >= 100 ? "#EF4444" : "#F59E0B",
      });
    }
  }

  // Per description breakdown (top 6)
  const byDesc = {};
  despesas.forEach(d => { byDesc[d.descricao] = (byDesc[d.descricao] || 0) + d.valor; });
  const topDesc = Object.entries(byDesc).sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Donut chart: SVG
  const radius = 54, cx = 70, cy = 70, circ = 2 * Math.PI * radius;
  let offset = 0;
  const slices = totalGasto > 0
    ? catTotals.filter(c => c.gasto > 0).map(c => {
        const pctSlice = c.gasto / totalGasto;
        const dash = pctSlice * circ;
        const slice = { id: c.id, color: c.color, dash, offset, label: c.label, pct: (pctSlice * 100).toFixed(0) };
        offset += dash;
        return slice;
      })
    : [];

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Análise de gastos</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px 32px" }}>

        {/* Summary row */}
        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          {[
            { label: "Total gasto", value: totalGasto, color: "#EF4444" },
            { label: "Saldo restante", value: saldo, color: saldo >= 0 ? "#22C55E" : "#EF4444" },
          ].map((item, i) => (
            <div key={i} style={{ flex: 1, background: "#0F0F0F", border: "1px solid #1A1A1A", borderRadius: 14, padding: "14px" }}>
              <div style={{ fontSize: "0.68em", color: "#8A8070", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 6 }}>{item.label.toUpperCase()}</div>
              <div style={{ fontSize: "1.1em", fontWeight: 800, color: item.color }}>{fmtKz(item.value)}</div>
            </div>
          ))}
        </div>

        {/* Padrões de comportamento */}
        {insights.length > 0 && (
          <>
            <div style={{ ...S.sectionTitle, padding: 0, marginBottom: 12 }}>O QUE OS TEUS GASTOS DIZEM</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 22 }}>
              {insights.map((ins, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12, background: "#0F0F0F", border: `1px solid ${ins.cor}30`, borderRadius: 12, padding: "12px 14px" }}>
                  <Emo e={ins.emoji} size={24} color="#F59E0B" fallback="sparkle" />
                  <div>
                    <div style={{ fontSize: "0.85em", fontWeight: 700, color: "#DDD", lineHeight: 1.3 }}>{ins.texto}</div>
                    <div style={{ fontSize: "0.72em", color: "#8A8070", marginTop: 3, lineHeight: 1.4 }}>{ins.detalhe}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Donut chart */}
        {despesas.length > 0 ? (
          <>
            <div style={{ ...S.sectionTitle, padding: 0, marginBottom: 14 }}>DISTRIBUIÇÃO POR CATEGORIA</div>
            <div style={{ background: "#0F0F0F", border: "1px solid #1A1A1A", borderRadius: 16, padding: "20px", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                {/* SVG Donut */}
                <svg width="140" height="140" style={{ flexShrink: 0 }}>
                  <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#1A1A1A" strokeWidth="18" />
                  {slices.map(s => (
                    <circle key={s.id} cx={cx} cy={cy} r={radius} fill="none"
                      stroke={s.color} strokeWidth="18"
                      strokeDasharray={`${s.dash} ${circ - s.dash}`}
                      strokeDashoffset={-(s.offset - circ / 4)}
                      style={{ transition: "stroke-dasharray 0.5s ease" }}
                    />
                  ))}
                  <text x={cx} y={cy - 6} textAnchor="middle" fill="#DDD" fontSize="11" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">GASTO</text>
                  <text x={cx} y={cy + 10} textAnchor="middle" fill="#F59E0B" fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">{(totalGasto > 0 && orcamentoTotal > 0) ? ((totalGasto/orcamentoTotal)*100).toFixed(0) : 0}%</text>
                </svg>
                {/* Legend */}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                  {catTotals.map(c => (
                    <div key={c.id}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                        <span style={{ fontSize: "0.8em", color: "#CCC", display: "flex", alignItems: "center", gap: 5 }}>
                          <span style={{ width: 8, height: 8, borderRadius: "50%", background: c.color, display: "inline-block" }} />
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Emo e={c.emoji} size={16} color={c.color} /> {c.label}</span>
                        </span>
                        <span style={{ fontSize: "0.78em", fontWeight: 700, color: c.gasto > c.orcamento ? "#EF4444" : c.color }}>
                          {c.orcamento > 0 ? ((c.gasto / c.orcamento) * 100).toFixed(0) : 0}%
                        </span>
                      </div>
                      <div style={{ height: 4, background: "#1A1A1A", borderRadius: 2, overflow: "hidden" }}>
                        <div style={{ width: `${Math.min(100, c.orcamento > 0 ? (c.gasto / c.orcamento) * 100 : 0)}%`, height: "100%", background: c.gasto > c.orcamento ? "#EF4444" : c.color, borderRadius: 2, transition: "width 0.5s" }} />
                      </div>
                      <div style={{ fontSize: "0.7em", color: "#8A8070", marginTop: 2 }}>
                        {fmtKz(c.gasto)} / {fmtKz(c.orcamento)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Top spending items */}
            {topDesc.length > 0 && (
              <>
                <div style={{ ...S.sectionTitle, padding: 0, marginBottom: 12 }}>ONDE GASTAS MAIS</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {topDesc.map(([nome, total], i) => {
                    const exp = despesas.find(d => d.descricao === nome);
                    const cat = CATS.find(c => c.id === exp?.categoria);
                    const pctBar = totalGasto > 0 ? (total / totalGasto) * 100 : 0;
                    return (
                      <div key={nome} style={{ background: "#0F0F0F", border: "1px solid #1A1A1A", borderRadius: 12, padding: "12px 14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: "0.7em", fontWeight: 800, color: "#9F9582", minWidth: 16 }}>#{i + 1}</span>
                            <span style={{ fontSize: "0.9em", fontWeight: 600, color: "#DDD" }}>{nome}</span>
                            {cat && <span style={{ fontSize: "0.65em", background: `${cat.color}20`, color: cat.color, padding: "2px 7px", borderRadius: 10, fontWeight: 700 }}>{cat.label}</span>}
                          </div>
                          <span style={{ fontWeight: 700, color: "#EF4444", fontSize: "0.88em" }}>{fmtKz(total)}</span>
                        </div>
                        <div style={{ height: 3, background: "#1A1A1A", borderRadius: 2, overflow: "hidden" }}>
                          <div style={{ width: `${pctBar}%`, height: "100%", background: cat?.color || "#F59E0B", borderRadius: 2 }} />
                        </div>
                        <div style={{ fontSize: "0.68em", color: "#9F9582", marginTop: 3 }}>{pctBar.toFixed(1)}% do total gasto</div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#9F9582" }}>
            <div style={{ marginBottom: 12 }}><Icone nome="chart" size={52} color="#F59E0B" /></div>
            <div style={{ fontWeight: 700, color: "#8A8070", marginBottom: 8 }}>Ainda sem dados</div>
            <div style={{ fontSize: "0.85em" }}>Regista as tuas primeiras despesas para ver os gráficos.</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── PRÉ-RESERVA BANNER (shown after saving expense from day 4 onwards) ─────────
// ── TRIAL EXPIRED SCREEN — Pagamento ─────────────────────────────────────────
function AnelContagem({ diasRestantes, total = TRIAL_DAYS }) {
  const frac = Math.max(0, Math.min(1, diasRestantes / total));
  const r = 34, circ = 2 * Math.PI * r;
  const preenchido = circ * frac;
  // Cor aquece nos últimos 3 dias (âmbar → vermelho)
  const critico = diasRestantes <= 3;
  const cor = critico ? "#EF4444" : "#F59E0B";
  return (
    <div style={{ position: "relative", width: 84, height: 84, flexShrink: 0 }}>
      <svg width="84" height="84" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="42" cy="42" r={r} fill="none" stroke="#1E1E1E" strokeWidth="6" />
        <circle cx="42" cy="42" r={r} fill="none" stroke={cor} strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${preenchido} ${circ}`}
          style={{ transition: "stroke-dasharray 0.5s ease, stroke 0.3s ease" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: "1.7em", fontWeight: 800, color: cor, lineHeight: 1 }}>{diasRestantes}</div>
        <div style={{ fontSize: "0.55em", color: "#8A8070", fontWeight: 700, letterSpacing: "0.05em", marginTop: 1 }}>
          {diasRestantes === 1 ? "DIA" : "DIAS"}
        </div>
      </div>
    </div>
  );
}


// ── PAGAMENTO POR REFERÊNCIA (BAI Paga) ───────────────────────────────────────────────────────────
// O servidor gera a referência, fixa o valor e confirma o pagamento. Aqui só se pede, mostra e consulta.
// Um pedido por vez: a substituição de uma referência pendente é solicitada ao backend através do endpoint de criação.
const ESTADO_PAGAMENTO = {
  a_criar: { txt: "A criar a referência", cor: "#F59E0B" }, pendente: { txt: "A aguardar pagamento", cor: "#F59E0B" },
  pago: { txt: "Pago", cor: "#22C55E" }, expirado: { txt: "Referência expirada", cor: "#EF4444" },
  falhado: { txt: "Pagamento falhado", cor: "#EF4444" }, cancelado: { txt: "Pedido cancelado", cor: "#EF4444" },
};
const estadoAberto = (e) => e === "a_criar" || e === "pendente";
const expiraValida = (p) => { const t = p && typeof p.expira_em === "string" ? Date.parse(p.expira_em) : NaN; return Number.isFinite(t) && t > Date.now(); };
const refCopiavel = (p, aguardaExp) => !!p && estadoAberto(p.estado) && !aguardaExp && expiraValida(p);
function ReferenciaBaiPaga({ plano, preco, cfg, uid, onVoltar, onConfirmado, onAtualizarCfg }) {
  const [pedido, setPedido] = useState(null);
  const [aviso, setAviso] = useState(null);          // { tipo: "ok" | "info" | "erro", texto }
  const [aOcupar, setAOcupar] = useState(false);
  const [incerto, setIncerto] = useState(false);     // resposta incerta: só se consulta, não se gera outra
  const [aguardaExp, setAguardaExp] = useState(false);
  const [copiado, setCopiado] = useState(null);
  const [aProcurar, setAProcurar] = useState(true);   // ao abrir, consulta-se sempre o pedido existente antes de oferecer «Gerar»
  const verificado = useRef(false);                   // só depois de uma consulta conclusiva se pode oferecer «Gerar»
  const conclusivoRef = useRef(false);                // a última consulta (ou criação) foi conclusiva: condição para criar e copiar
  const [conclusivo, setConclusivoSt] = useState(false);
  const [ocupadoSt, setOcupadoSt] = useState(false);  // consulta ou operação em curso (qualquer uma)
  const marcarConclusivo = (v) => { conclusivoRef.current = v; verificado.current = v; setConclusivoSt(v); };
  const ocupar = (v) => { emVoo.current = v; if (vivo.current) setOcupadoSt(v); };
  const cfgPendente = !!(cfg.tem_pagamento_bai_paga_pendente || cfg.pedido_bai_paga_pendente);
  const vivo = useRef(true);
  const emVoo = useRef(false);
  const confirmou = useRef(false);
  const pedidoRef = useRef(null); pedidoRef.current = pedido;
  const aguardaExpRef = useRef(false);
  const onConfirmadoRef = useRef(onConfirmado); onConfirmadoRef.current = onConfirmado;
  const onAtualizarCfgRef = useRef(onAtualizarCfg); onAtualizarCfgRef.current = onAtualizarCfg;
  const valido = (r) => vivo.current && (!r.uid || r.uid === uid); // resposta de outra sessão/conta é ignorada

  const aplicar = (i) => {
    // Há (ou passou a haver) um pedido: a configuração oficial é relida para refletir o pedido pendente se o cliente mudar de plano e voltar.
    if (i.pedido && !pedidoRef.current && onAtualizarCfgRef.current) onAtualizarCfgRef.current();
    if (i.pedido) setPedido(i.pedido);
    const agu = (i.pedido && i.pedido.estado_apresentacao === "aguardar_confirmacao_expiracao") || i.tipo === "aguardar";
    setAguardaExp(!!agu);
    // Pago: resposta «pagamento_ja_confirmado» ou um pedido que a consulta devolve já no estado «pago».
    if ((i.tipo === "pago" || (i.pedido && i.pedido.estado === "pago")) && !confirmou.current) { confirmou.current = true; if (onConfirmadoRef.current) onConfirmadoRef.current(); }
    if (i.tipo === "indisponivel") setAviso({ tipo: "erro", texto: i.mensagem || "O pagamento por referência está temporariamente indisponível. Tenta daqui a pouco." });
    else if (i.tipo === "encerrado") setAviso({ tipo: "info", texto: i.mensagem || "O pedido anterior foi encerrado. Podes gerar uma nova referência." });
    else if (i.tipo === "aguardar") setAviso({ tipo: "info", texto: i.mensagem || "Estamos a processar o teu pedido. Consulta o estado dentro de instantes." });
    else if (i.tipo === "erro") setAviso({ tipo: "erro", texto: i.mensagem || "Não foi possível concluir. Consulta o estado antes de tentares de novo." });
    else if (i.tipo === "sessao") setAviso({ tipo: "erro", texto: i.mensagem });
    else if (i.tipo === "referencia" || i.tipo === "pago") setAviso(null);
  };
  const consultar = async (manual) => {
    if (emVoo.current) return;
    ocupar(true); if (manual) { setAOcupar(true); setAviso(null); }
    marcarConclusivo(false);                          // nova consulta: a confirmação anterior deixa de valer
    try {
      const p = pedidoRef.current;
      const r = await pagConsultar(p && p.pagamento_id ? { modo: "individual", pagamento_id: p.pagamento_id } : { modo: "actual" });
      if (!valido(r)) return;
      const i = interpretarPedido(r);
      // Qualquer incerteza (rede, timeout, 503, resposta incompleta, resultado desconhecido, erro, sessão) bloqueia já a criação e a cópia.
      // Só são conclusivos os resultados explícitos: referência (estado conhecido), pago, aguardar, encerrado e sem_pedido.
      const conclusivoTipo = ["referencia", "pago", "aguardar", "encerrado", "sem_pedido"].includes(i.tipo);
      const semPedidoSuspeito = i.tipo === "sem_pedido" && (cfgPendente || (pedidoRef.current && estadoAberto(pedidoRef.current.estado)));   // o servidor diz que há pedido: resposta incompleta, não «sem pagamento»
      if (!conclusivoTipo || semPedidoSuspeito) {
        setIncerto(true);
        setAviso({ tipo: "erro", texto: i.tipo === "sessao" && i.mensagem ? i.mensagem : "Não conseguimos confirmar o estado do teu pagamento. Consulta o estado antes de gerares outra referência ou de copiares os dados." });
        return;
      }
      marcarConclusivo(true); setIncerto(false);
            if (i.tipo === "sem_pedido") {         if (!pedidoRef.current && cfg.pode_criar_referencia === true) {           ocupar(false);           await gerar({ consultaConclusiva: true });           return;         }          if (!pedidoRef.current) {           setAviso({             tipo: "info",             texto: "Não tens nenhuma referência por pagar.",           });         }          return;       }
      aplicar(i);
    } finally { ocupar(false); if (vivo.current) { setAOcupar(false); setAProcurar(false); } }
  };
  const [mudancaErro, setMudancaErro] = useState(false);
  const gerar = async (opc) => {
    const existente = pedidoRef.current;
    const estadosTerminais = ["expirado", "falhado", "cancelado"];
    const trocaPlanoPendente = !!existente && estadoAberto(existente.estado) && existente.plano !== plano;
    const trocaPlanoSolicitada = !!(opc && opc.trocaPlano === true && trocaPlanoPendente);
    // A configuração pode bloquear uma nova referência enquanto existe uma pendente.
    // Para mudar de plano, só contornamos esse bloqueio se o BAI Paga continuar disponível;
    // a substituição/cancelamento da referência anterior é feita pelo próprio backend.
    const podeCriar = cfg.pode_criar_referencia === true || (
      trocaPlanoSolicitada &&
      cfg.modo === "bai_paga" &&
      cfg.pagamentos_bai_paga_disponiveis === true &&
      cfg.pagamentos_temporariamente_indisponiveis !== true
    );
    const consultaConclusiva = !!(opc && opc.consultaConclusiva === true);      if (       emVoo.current ||       (incerto && !consultaConclusiva) ||       !verificado.current ||       !conclusivoRef.current ||       !podeCriar     ) {
      if (trocaPlanoSolicitada && !podeCriar && vivo.current) {
        setMudancaErro(true);
        setAviso({ tipo: "erro", texto: cfg.mensagem || "Neste momento não é possível actualizar o teu plano. Tenta novamente mais tarde." });
      }
      return;
    }
    if (existente && !estadosTerminais.includes(existente.estado) && !trocaPlanoSolicitada) return;

    if (trocaPlanoSolicitada) setMudancaErro(false);
    ocupar(true);
    setAOcupar(true);
    setAviso(null);
    marcarConclusivo(false);

    try {
      const r = await pagCriarReferencia(plano);
      if (!valido(r)) return;
      let i = interpretarPedido(r);

      if (i.tipo === "incerto" || i.tipo === "indisponivel" || i.tipo === "erro") {
        // Se a resposta da criação for incerta, consultar antes de qualquer nova tentativa.
        const rc = await pagConsultar({ modo: "actual" });
        if (!valido(rc)) return;
        const ic = interpretarPedido(rc);
        if (ic.tipo === "referencia" || ic.tipo === "pago" || ic.tipo === "aguardar") {
          i = ic;
        } else if (ic.tipo === "sem_pedido" || ic.tipo === "encerrado") {
          marcarConclusivo(true);
          if (trocaPlanoSolicitada) setMudancaErro(true);
          setAviso({
            tipo: "info",
            texto: i.tipo === "indisponivel"
              ? (i.mensagem || "O pagamento por referência está temporariamente indisponível. Não foi criada nenhuma referência; tenta daqui a pouco.")
              : "Não foi criada nenhuma referência. Podes tentar de novo."
          });
          return;
        } else {
          setIncerto(true);
          if (trocaPlanoSolicitada) setMudancaErro(true);
          setAviso({ tipo: "erro", texto: "Não conseguimos confirmar se a referência foi criada. Consulta o estado antes de tentares de novo." });
          return;
        }
      }

      // «A aguardar» ainda não confirma que a nova referência substituiu a anterior.
      if (trocaPlanoSolicitada && i.tipo === "aguardar") {
        if (i.pedido) { setPedido(i.pedido); pedidoRef.current = i.pedido; }
        setIncerto(true);
        setMudancaErro(true);
        setAviso({ tipo: "info", texto: "Estamos a actualizar o teu plano. Consulta o estado dentro de instantes." });
        return;
      }

      // Nunca mostramos a mudança como concluída se o servidor ainda devolver o plano antigo.
      if (trocaPlanoSolicitada && i.tipo === "referencia" && (!i.pedido || i.pedido.plano !== plano)) {
        if (i.pedido) { setPedido(i.pedido); pedidoRef.current = i.pedido; }
        marcarConclusivo(true);
        setIncerto(false);
        setMudancaErro(true);
        setAviso({ tipo: "erro", texto: "A referência anterior continua activa. Não foi possível mudar o plano. Podes tentar novamente." });
        return;
      }

      if (!["referencia", "pago", "aguardar"].includes(i.tipo)) {
        setIncerto(true);
        if (trocaPlanoSolicitada) setMudancaErro(true);
        setAviso({ tipo: "erro", texto: "Não conseguimos confirmar se a referência foi criada. Consulta o estado antes de tentares de novo." });
        return;
      }

      marcarConclusivo(true);
      setIncerto(false);
      if (trocaPlanoSolicitada) setMudancaErro(false);
      aplicar(i);
    } finally {
      ocupar(false);
      if (vivo.current) setAOcupar(false);
    }
  };
  const consultarRef = useRef(null); consultarRef.current = consultar;
  const procurarAoAbrir = useRef(aProcurar);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  useEffect(() => { if (procurarAoAbrir.current) consultarRef.current(false); }, []); // recupera um pedido existente ao abrir
  // Polling controlado: 10 s com a app visível (30 s passados 5 min); em segundo plano não consulta e retoma ao voltar.
  const idPedido = pedido ? (pedido.pagamento_id || pedido.id || "x") : null;
  const aberto = !!pedido && estadoAberto(pedido.estado);
  useEffect(() => {
    if (!aberto) return;
    let parado = false, t = null, n = 0;
    const agendar = () => { if (!parado) t = setTimeout(passo, n > 30 ? 30000 : 10000); };
    const passo = async () => { if (parado) return; if (!document.hidden) { n++; await consultarRef.current(false); } agendar(); };
    const vis = () => { if (!document.hidden && !parado) { clearTimeout(t); passo(); } };
    document.addEventListener("visibilitychange", vis);
    agendar();
    return () => { parado = true; clearTimeout(t); document.removeEventListener("visibilitychange", vis); };
  }, [idPedido, aberto]);

  const copiar = async (chave, texto) => {
    if (!refCopiavel(pedidoRef.current, aguardaExpRef.current) || !conclusivoRef.current || emVoo.current) return;   // validade verificada no momento do toque, não só ao desenhar
    let ok = false;
    try { await navigator.clipboard.writeText(String(texto)); ok = true; } catch (e) {}
    if (!ok) { try { const ta = document.createElement("textarea"); ta.value = String(texto); document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); document.body.removeChild(ta); } catch (e) {} }
    if (ok) { setCopiado(chave); setTimeout(() => { if (vivo.current) setCopiado(null); }, 2000); }
  };

  const [, refrescar] = useState(0);
  const expiraEm = pedido && typeof pedido.expira_em === "string" ? Date.parse(pedido.expira_em) : NaN;
  useEffect(() => {   // redesenha quando a validade termina, para os botões «Copiar» deixarem de aparecer
    if (!Number.isFinite(expiraEm) || expiraEm <= Date.now()) return;
    const id = setTimeout(() => refrescar(n => n + 1), Math.min(2147483000, expiraEm - Date.now() + 200));
    return () => clearTimeout(id);
  }, [expiraEm]);
  aguardaExpRef.current = aguardaExp;
  const expiraPassou = !!pedido && estadoAberto(pedido.estado) && !expiraValida(pedido);
  const emEspera = !!pedido && estadoAberto(pedido.estado) && (aguardaExp || expiraPassou);
  const referenciaValida = refCopiavel(pedido, aguardaExp) && (conclusivo || ocupadoSt);   // inconclusiva ⇒ nada para copiar; durante uma consulta fica visível mas desactivada
  const copiarAgora = referenciaValida && conclusivo && !ocupadoSt;   // só se copia uma referência válida (nunca paga, expirada, cancelada, falhada, inconclusiva ou sem data de validade)
  const referenciaInvalida = !!pedido && ["expirado", "falhado", "cancelado"].includes(pedido.estado);
  const podeNova = !pedido || ["expirado", "falhado", "cancelado"].includes(pedido.estado);
  // O pedido existente é mostrado até o backend confirmar a substituição pelo plano escolhido.
  const planoMostrado = pedido && (pedido.plano === "anual" || pedido.plano === "mensal") ? pedido.plano : plano;
  const outroPlano = !!pedido && estadoAberto(pedido.estado) && planoMostrado !== plano;
  const mudancaTentada = useRef(null);
  const chaveMudanca = outroPlano ? `${pedido.pagamento_id}|${plano}` : null;
  useEffect(() => {
    if (!chaveMudanca) { mudancaTentada.current = null; return; }
    if (aOcupar || aProcurar || incerto || mudancaTentada.current === chaveMudanca) return;
    mudancaTentada.current = chaveMudanca;
    gerar({ trocaPlano: true });
  }, [chaveMudanca, aOcupar, aProcurar, incerto]);
  const actualizando = outroPlano && !mudancaErro && !incerto;
  const caixaAviso = aviso && (
    <div role="status" style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", lineHeight: 1.5,
      background: aviso.tipo === "erro" ? "#EF444422" : aviso.tipo === "ok" ? "#22C55E22" : "#F59E0B1F", color: aviso.tipo === "erro" ? "#EF4444" : aviso.tipo === "ok" ? "#22C55E" : "#F59E0B" }}>{aviso.texto}</div>
  );
  const Linha = ({ rot, children }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid #1A1A1A" }}>
      <span style={{ color: "#8A8070", fontSize: "0.8em" }}>{rot}</span><span style={{ color: "#E8E0D0", fontSize: "0.9em", fontWeight: 600, textAlign: "right", wordBreak: "break-all" }}>{children}</span>
    </div>
  );
  const btnCopiar = (chave, texto) => (
    <button onClick={() => copiar(chave, texto)} disabled={!copiarAgora} style={{ opacity: copiarAgora ? 1 : 0.4, marginLeft: 8, background: "transparent", border: "1px solid #2A2A2A", borderRadius: 8, padding: "4px 10px", color: "#F59E0B", fontSize: "0.72em", cursor: "pointer", fontFamily: "inherit" }}>
      {copiado === chave ? "Copiado" : "Copiar"}
    </button>
  );
  return (
    <div style={S.setup}>
      <div style={S.setupCard}>
        <button onClick={onVoltar} style={{ background: "transparent", border: "none", color: "#8A8070", fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit", marginBottom: 16, padding: 0 }}>‹ Mudar de plano</button>
        <div style={{ ...S.logo, marginBottom: 4, fontSize: "1.1em" }}>Pagamento por referência</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid #1A1A1A" }}>
          <span style={{ color: "#A09880", fontSize: "0.88em" }}>Plano {(actualizando ? plano : planoMostrado) === "anual" ? "Anual" : "Mensal"}</span>
          <span style={{ textAlign: "right" }}>
            <span style={{ display: "block", color: "#8A8070", fontSize: "0.68em", fontWeight: 600 }}>Valor a pagar</span>
            <span style={{ color: "#F59E0B", fontSize: "1.1em", fontWeight: 800 }}>{!actualizando && pedido && pedido.valor != null ? fmtValorKz(pedido.valor, pedido.moeda) : (preco ? fmtValorKz(preco.valor, preco.moeda) : "—")}</span>
          </span>
        </div>
        {caixaAviso}
        {actualizando && <div role="status" style={{ color: "#A09880", fontSize: "0.9em", marginBottom: 16 }}>A actualizar o teu plano…</div>}
        {aProcurar && !pedido && <div style={{ color: "#A09880", fontSize: "0.9em", marginBottom: 16 }}>A verificar se já tens uma referência…</div>}

        {!pedido && !aProcurar && (
          incerto ? (
            <button onClick={() => consultar(true)} disabled={aOcupar} style={{ ...S.btn, opacity: aOcupar ? 0.6 : 1 }}>{aOcupar ? "A consultar…" : "Consultar estado"}</button>
          ) : cfg.pode_criar_referencia !== true ? (
            <div style={{ padding: "12px 14px", borderRadius: 10, background: "#F59E0B1F", color: "#F59E0B", fontSize: "0.84em", lineHeight: 1.5 }}>{cfg.mensagem || "Neste momento não é possível gerar uma referência."}</div>
          ) : (
            <button onClick={gerar} disabled={aOcupar} style={{ ...S.btn, opacity: aOcupar ? 0.6 : 1 }}>{aOcupar ? "A gerar a referência…" : "Gerar referência"}</button>
          )
        )}

        {pedido && !actualizando && (
          <>
            <div style={{ background: "#0D0D0D", border: "1px solid #1E1E1E", borderRadius: 14, padding: "6px 16px", marginBottom: 14 }}>
              <Linha rot="Beneficiário">JEZ CONSULTORIA</Linha>
              <Linha rot="Entidade"><span>{pedido.entidade != null ? String(pedido.entidade) : "—"}</span>{referenciaValida && pedido.entidade != null && btnCopiar("ent", pedido.entidade)}</Linha>
              <Linha rot="Referência">
                <span style={referenciaInvalida ? { textDecoration: "line-through", color: "#6A6255" } : { letterSpacing: "0.04em" }}>{pedido.referencia_numero != null ? String(pedido.referencia_numero) : "—"}</span>
                {referenciaValida && pedido.referencia_numero != null && btnCopiar("ref", pedido.referencia_numero)}
              </Linha>
              {pedido.expira_em && (
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0 6px", fontSize: "0.72em", color: "#6A6255" }}>
                  <span>Validade</span><span>{fmtDataHoraLuanda(pedido.expira_em)}</span>
                </div>
              )}
            </div>
            {emEspera && (
              <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", lineHeight: 1.5, background: "#F59E0B1F", color: "#F59E0B" }}>
                O prazo desta referência terminou, mas ainda estamos a confirmar com o servidor. Não pagues de novo nem geres outra referência até teres confirmação.
              </div>
            )}
            {pedido.estado === "pago" && (
              <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.88em", lineHeight: 1.5, background: "#22C55E22", color: "#22C55E", fontWeight: 700 }}>Pagamento confirmado.</div>
            )}
            {["expirado", "falhado", "cancelado"].includes(pedido.estado) && (
              <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", lineHeight: 1.5, background: "#EF444422", color: "#EF4444" }}>
                Esta referência já não é válida. Não a uses. Gera uma nova para continuares.
              </div>
            )}
<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
  {(emEspera || incerto) && (
    <button onClick={() => consultar(true)} disabled={aOcupar} style={{ ...S.btn, opacity: aOcupar ? 0.6 : 1 }}>
      {aOcupar ? "A consultar…" : "Consultar estado"}
    </button>
  )}
  {((podeNova && !incerto && !emEspera && cfg.pode_criar_referencia === true) || (outroPlano && !incerto)) && (
    <button onClick={outroPlano ? () => gerar({ trocaPlano: true }) : gerar} disabled={aOcupar} style={{ ...S.btn, opacity: aOcupar ? 0.6 : 1 }}>
      {aOcupar && outroPlano ? "A actualizar o teu plano…" : aOcupar ? "A gerar a referência…" : outroPlano ? "Tentar de novo" : "Gerar nova referência"}
    </button>
  )}
</div>
          </>
        )}
      </div>
    </div>
  );
}

function TrialExpiredScreen({ planoInicial, dentroDoTeste: dentroDoTesteLocal = false, diasRestantes = 0, onFechar, onVoltarDefinicoes, subscricaoExpirada = false, onTrocarConta, cfg = null, uid = null, onRecarregarConfig, onConfirmado, onComoPagar, renovacao = false, onEliminarConta }) {
  // ── PAGAMENTO VIA GATEWAY (AppyPay / BAI) ──
  // [DEV] Ao tocar num método, iniciar o pagamento no gateway enviando:
  //         merchant_reference = user_id  (liga o pagamento à conta)
  //         metadata = { plano, dentro_trial }
  //       A confirmação chega pelo webhook (ver doc do backend) e ativa o acesso.
  // REGRA DE PREÇO: os valores aplicáveis e normais vêm sempre do servidor.
  // A percentagem de desconto é calculada a partir desses valores; não é fixada no frontend.
  const [etapa, setEtapa] = useState("escolha"); // escolha | metodo
  const [plano, setPlano] = useState(planoInicial || "anual");
  const [aTrocarConta, setATrocarConta] = useState(false);
  // Ao abrir, volta a pedir a configuração oficial de pagamentos (método, preços e estado dos pedidos).
  const recarregarCfgRef = useRef(onRecarregarConfig); recarregarCfgRef.current = onRecarregarConfig;
  useEffect(() => { if (recarregarCfgRef.current) recarregarCfgRef.current(); }, []);

  // Preços e método vêm SEMPRE do servidor (appypay-config-pagamentos). Sem configuração fiável, não se mostra preço
  // nem se assume nenhum método de pagamento.
  const cfgOk = !!cfg && cfg.estado === "ok" && !!cfg.dados;
  const cd = cfgOk ? cfg.dados : null;
  const precoSrv = (pl) => (cd ? precoDoPlano(cd.planos, pl) : null);
  const dentroDoTeste = cd && typeof cd.dentro_do_trial === "boolean" ? cd.dentro_do_trial : dentroDoTesteLocal;
  const NOME_PLANO = { anual: { periodo: "por ano", nome: "Anual" }, mensal: { periodo: "por mês", nome: "Mensal" } };
  const p = NOME_PLANO[plano];
 
const prAtual = precoSrv(plano);
const precoAnual = precoSrv("anual");

const normalAnualExibicao = precoAnual
  ? (precoAnual.precoReferencia || precoAnual.normal)
  : null;

const normalAtualExibicao = plano === "anual"
  ? normalAnualExibicao
  : (prAtual ? prAtual.normal : null);

const descontoAnualPct = precoAnual && normalAnualExibicao > precoAnual.valor
  ? Math.round(
      ((normalAnualExibicao - precoAnual.valor) / normalAnualExibicao) * 100
    )
  : 0;

const dados = {
  valor: prAtual ? fmtValorKz(prAtual.valor, prAtual.moeda) : "—",
  cheio: prAtual && normalAtualExibicao != null && normalAtualExibicao > prAtual.valor
    ? fmtValorKz(normalAtualExibicao, prAtual.moeda)
    : null,
  periodo: p.periodo,
  nome: p.nome
};

const descontoPct = prAtual && normalAtualExibicao > prAtual.valor
  ? Math.round(
      ((normalAtualExibicao - prAtual.valor) / normalAtualExibicao) * 100
    )
  : 0;

  const modo = cd ? cd.modo : null;
  const pagIndisponivel = cd && (modo === "manutencao" || cd.pagamentos_temporariamente_indisponiveis === true);
  // O BAI Paga é o único método. Só é possível quando o servidor o AUTORIZA explicitamente (campo ausente = não autorizado).
  const metodoPossivel = cd && !pagIndisponivel && modo === "bai_paga" && cd.pagamentos_bai_paga_disponiveis === true;
  const etapaEf = etapa === "metodo" && (!metodoPossivel || !prAtual) ? "escolha" : etapa; // sem método fiável não se avança

  // ── PÁGINA 1 — ESCOLHA DO PLANO ──
  if (etapaEf === "escolha") {
    return (
      <div style={S.setup}>
        <div style={S.setupCard}>
          {onFechar && (
            <button onClick={onFechar} aria-label="Fechar"
              style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 14px)", right: 16, zIndex: 50, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "#141414", border: "1px solid #2A2A2A", borderRadius: "50%", color: "#E8E0D0", fontSize: "1.1em", cursor: "pointer", fontFamily: "inherit", lineHeight: 1 }}><Icone nome="x" size={20} /></button>
          )}

          {dentroDoTeste ? (
            // Dentro do período de teste — oferta de desconto com anel de urgência
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
                <AnelContagem diasRestantes={diasRestantes} />
                <div>
                  <div style={{ fontSize: "1.15em", fontWeight: 800, color: "#F59E0B", lineHeight: 1.2 }}>{descontoPct > 0 ? `Paga agora e poupa ${descontoPct}%` : "Paga agora e garante o teu plano"}</div>
                  <div style={{ fontSize: "0.82em", color: "#A09880", marginTop: 4, lineHeight: 1.4 }}>
                    Só enquanto durar o teu período gratuito.
                  </div>
                </div>
              </div>
            </>
          ) : renovacao ? (
            <>
              {onVoltarDefinicoes && (
                <button onClick={onVoltarDefinicoes} style={{ background: "transparent", border: "none", color: "#8A8070", fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit", marginBottom: 16, padding: 0, display: "block" }}>‹ Voltar às Definições</button>
              )}
              <div style={{ marginBottom: 12 }}><Icone nome="card" size={44} color="#F59E0B" /></div>
              <div style={{ ...S.logo, marginBottom: 8 }}>Renovar a subscrição</div>
              <p style={{ color: "#A09880", fontSize: "0.92em", lineHeight: 1.6, marginBottom: 22 }}>
                O teu acesso continua activo. Podes pagar já a renovação.
              </p>
            </>
          ) : subscricaoExpirada ? (
            <>
              <div style={{ marginBottom: 12 }}><Icone nome="hourglass" size={44} color="#F59E0B" /></div>
              <div style={{ ...S.logo, marginBottom: 8 }}>A tua subscrição expirou</div>
              <p style={{ color: "#A09880", fontSize: "0.92em", lineHeight: 1.6, marginBottom: 22 }}>
                Os teus dados estão guardados. Renova para continuares a saber, todos os dias, quanto podes gastar.
              </p>
            </>
          ) : (
            <>
              <div style={{ marginBottom: 12 }}><Icone nome="unlock" size={44} color="#F59E0B" /></div>
              <div style={{ ...S.logo, marginBottom: 8 }}>Os teus 7 dias gratuitos acabaram</div>
              <p style={{ color: "#A09880", fontSize: "0.92em", lineHeight: 1.6, marginBottom: 22 }}>
                Já sabes o que é abrir o telemóvel e saber exactamente quanto podes gastar hoje. Continua a gastar sem culpa.
              </p>
            </>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 22 }}>
            <button   onClick={() => {     setPlano("anual");     setEtapa("metodo");   }}   disabled={!metodoPossivel || !precoAnual}
              style={{ position: "relative", textAlign: "left", background: plano === "anual" ? "#F59E0B12" : "#0A0A0A", border: `2px solid ${plano === "anual" ? "#F59E0B" : "#1E1E1E"}`, borderRadius: 16, padding: "16px 18px", cursor: "pointer", fontFamily: "inherit" }}>
              <div style={{ position: "absolute", top: -10, right: 16, background: "#22C55E", color: "#000", fontSize: "0.68em", fontWeight: 800, padding: "3px 10px", borderRadius: 20 }}>{descontoAnualPct > 0
                  ? (dentroDoTeste
                      ? `POUPA ${descontoAnualPct}%`
                      : `POUPA ${fmtValorKz(normalAnualExibicao - precoAnual.valor, precoAnual.moeda)}`)
                  : "MAIS ESCOLHIDO"}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${plano === "anual" ? "#F59E0B" : "#444"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {plano === "anual" && <div style={{ width: 11, height: 11, borderRadius: "50%", background: "#F59E0B" }} />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "0.95em", fontWeight: 800, color: "#E8E0D0" }}>Anual</div>
                  <div style={{ fontSize: "0.78em", color: "#8A8070", marginTop: 2 }}>
                    {precoAnual
                      ? <>{normalAnualExibicao > precoAnual.valor && <><span style={{ textDecoration: "line-through" }}>{fmtValorKz(normalAnualExibicao, precoAnual.moeda)}</span> &nbsp;</>}<span style={{ color: "#22C55E", fontWeight: 700 }}>{fmtValorKz(precoAnual.valor, precoAnual.moeda)}</span> por ano</>
                      : "Preço por confirmar"}
                  </div>
                </div>
              </div>
            </button>

            <button   onClick={() => {     setPlano("mensal");     setEtapa("metodo");   }}   disabled={!metodoPossivel || !precoSrv("mensal")}
              style={{ textAlign: "left", background: plano === "mensal" ? "#F59E0B12" : "#0A0A0A", border: `2px solid ${plano === "mensal" ? "#F59E0B" : "#1E1E1E"}`, borderRadius: 16, padding: "16px 18px", cursor: "pointer", fontFamily: "inherit" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${plano === "mensal" ? "#F59E0B" : "#444"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {plano === "mensal" && <div style={{ width: 11, height: 11, borderRadius: "50%", background: "#F59E0B" }} />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "0.95em", fontWeight: 800, color: "#E8E0D0" }}>Mensal</div>
                  <div style={{ fontSize: "0.78em", color: "#8A8070", marginTop: 2 }}>
                    {precoSrv("mensal") ? `${fmtValorKz(precoSrv("mensal").valor, precoSrv("mensal").moeda)} por mês` : "Preço por confirmar"}
                  </div>
                </div>
              </div>
            </button>
          </div>

          {!cfg || cfg.estado === "a_carregar" ? (
            <div style={{ fontSize: "0.84em", color: "#A09880", textAlign: "center", marginBottom: 12 }}>A verificar o método de pagamento…</div>
          ) : !cfgOk ? (
            <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", lineHeight: 1.5, background: "#EF444422", color: "#EF4444" }}>
              {cfg.rede ? "Sem ligação ao servidor." : "Não foi possível verificar o método de pagamento."} Os teus dados estão guardados.{" "}
              <button onClick={onRecarregarConfig} style={{ background: "transparent", border: "none", color: "#F59E0B", fontWeight: 800, cursor: "pointer", fontFamily: "inherit", padding: 0, textDecoration: "underline" }}>Tentar de novo</button>
            </div>
          ) : pagIndisponivel || !metodoPossivel ? (
            <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", lineHeight: 1.5, background: "#F59E0B1F", color: "#F59E0B" }}>
              {cd.mensagem || "Os pagamentos estão temporariamente indisponíveis. Os teus dados estão guardados; volta a tentar daqui a pouco."}
            </div>
          ) : null}
         


          <p style={{ fontSize: "0.8em", color: "#8A8070", textAlign: "center", lineHeight: 1.6, marginTop: 18 }}>
            Precisas de ajuda a pagar? Fala connosco no WhatsApp:{" "}
            <a href={`https://wa.me/${CONTACTOS.whatsapp}`} target="_blank" rel="noopener noreferrer" style={{ color: "#F59E0B", textDecoration: "none", fontWeight: 700 }}>+244 {CONTACTOS.whatsappTexto}</a>
            <br />
            Sem WhatsApp? Escreve para{" "}
            <a href={`mailto:${CONTACTOS.invoice}`} style={{ color: "#F59E0B", textDecoration: "none", fontWeight: 600 }}>{CONTACTOS.invoice}</a>
          </p>

          {onEliminarConta && (
            <button onClick={onEliminarConta} disabled={aTrocarConta} style={{ width: "100%", background: "transparent", border: "none", color: "#EF4444", fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit", marginTop: 8, padding: 8 }}>Eliminar conta</button>
          )}
          {onTrocarConta && (
            <button
              disabled={aTrocarConta}
              onClick={async () => { setATrocarConta(true); try { await onTrocarConta(); } finally { setATrocarConta(false); } }}
              style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", marginTop: 8, padding: "8px" }}>
              {aTrocarConta ? "A terminar sessão…" : "Iniciar sessão com outra conta"}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── PÁGINA 2 — pagamento por referência (único método) ──
  return <ReferenciaBaiPaga plano={plano} preco={prAtual} cfg={cd} uid={uid} onVoltar={() => setEtapa("escolha")} onConfirmado={onConfirmado} onAtualizarCfg={onRecarregarConfig} />;
}

// ── BOTTOM NAV ────────────────────────────────────────────────────────────────
function BottomNav({ active, onHome, onGoals, onCharts, onSettings }) {
  const tabs = [
    { id: "dashboard", label: "Início",     icone: "home",    action: onHome },
    { id: "goals",     label: "Objectivos", icone: "target",  action: onGoals },
    { id: "charts",    label: "Gráficos",   icone: "chart",   action: onCharts },
    { id: "settings",  label: "Definições", icone: "sliders", action: onSettings },
  ];
  return (
    <div style={{
      position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
      width: "100%", maxWidth: 480,
      background: "#0B0B0B", borderTop: "1px solid #1E1E1E",
      display: "flex", zIndex: 100,
      padding: "8px 6px 0", paddingBottom: "calc(6px + env(safe-area-inset-bottom, 0px))",
    }}>
      {tabs.map(t => {
        const on = active === t.id;
        return (
          <button key={t.id} data-guia={`nav-${t.id}`} onClick={t.action} aria-current={on ? "page" : undefined}
            style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "2px 4px 4px", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
            <span style={{ width: 58, height: 30, borderRadius: 15, display: "flex", alignItems: "center", justifyContent: "center", background: on ? "rgba(245,158,11,0.16)" : "transparent", color: on ? "#F59E0B" : "#A39A88", transition: "background 0.15s" }}>
              <Icone nome={t.icone} size={23} sw={1.9} />
            </span>
            <span style={{ fontSize: 11, fontWeight: on ? 800 : 600, color: on ? "#F59E0B" : "#BDB3A0" }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── SISTEMA DE CONVITES ───────────────────────────────────────────────────────
function ConviteScreen({ convite, diasAtivos, onBack, onRecarregar, onObterCodigo, onFaq }) {
  const [copied, setCopied] = useState(null); // "codigo" | "msg"
  const [aObter, setAObter] = useState(false);
  const nivel = getNivel(diasAtivos);
  const nextNivel = NIVEIS[NIVEIS.indexOf(nivel) + 1];
  // Ao abrir, volta a pedir ao servidor o estado do programa e os números oficiais (nada é calculado localmente).
  const recarregarRef = useRef(onRecarregar); recarregarRef.current = onRecarregar;
  useEffect(() => { if (recarregarRef.current) recarregarRef.current(); }, []);

  const estado = convite ? convite.estado : "a_carregar";
  const saldo = convite && convite.saldo ? convite.saldo : null;
  const codigo = estado === "ok" && convite.codigo ? convite.codigo : null; // código oficial, gerado só pelo servidor
  const link = codigo ? `https://klaco.app/?ref=${codigo}` : null;
  const msgPartilha = link ? mensagemConvite(link) : "";
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? String(Math.max(0, Math.floor(n))) : "—"; };

  const copiar = async (chave, texto) => {
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; } catch (e) {}
    if (!ok) { try { const ta = document.createElement("textarea"); ta.value = texto; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); document.body.removeChild(ta); } catch (e) {} }
    if (ok) { setCopied(chave); setTimeout(() => setCopied(null), 2500); }
  };
  const handleWhatsApp = () => { if (msgPartilha) window.open(`https://wa.me/?text=${encodeURIComponent(msgPartilha)}`, "_blank"); };
  const obter = async () => { if (aObter) return; setAObter(true); try { await onObterCodigo(); } finally { setAObter(false); } };
  // O código oficial é pedido ao servidor automaticamente quando o programa está disponível mas ainda não há código.
  const tentouObter = useRef(false);
  useEffect(() => { if (estado === "ok" && !codigo && !tentouObter.current) { tentouObter.current = true; obter(); } }, [estado, codigo]);   // eslint-disable-line
  const cartao = { background: "#0F0F0F", border: "1px solid #1E1E1E", borderRadius: 14, padding: "14px 16px" };
  const Numero = ({ rotulo, valor, cor }) => (
    <div style={{ ...cartao, textAlign: "center", padding: "14px 8px" }}>
      <div style={{ fontSize: "1.4em", fontWeight: 800, color: cor || "#E8E0D0" }}>{valor}</div>
      <div style={{ fontSize: "0.7em", color: "#8A8070", marginTop: 4, lineHeight: 1.3 }}>{rotulo}</div>
    </div>
  );

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Convida e ganha</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px 32px" }}>

        {/* Nível actual */}
        <div style={{
          background: "linear-gradient(135deg,#1C1400,#0F0C00)",
          border: "1px solid rgba(245,158,11,0.25)",
          borderRadius: 20, padding: "22px 20px", marginBottom: 20, textAlign: "center",
        }}>
          <div style={{ marginBottom: 8 }}><Emo e={nivel.emoji} size={52} color="#F59E0B" /></div>
          <div style={{ fontSize: "0.65em", fontWeight: 700, letterSpacing: "0.12em", color: "#F59E0B80", marginBottom: 4 }}>
            O TEU NÍVEL
          </div>
          <div style={{ fontSize: "1.4em", fontWeight: 800, color: "#F59E0B" }}>{nivel.label}</div>
          <div style={{ fontSize: "0.78em", color: "#8A8070", marginTop: 6, lineHeight: 1.5 }}>{nivel.desc}</div>
          {nextNivel && (
            <div style={{ marginTop: 14, fontSize: "0.72em", color: "#9F9582" }}>
              Próximo nível: <span style={{ color: "#F59E0B80", display: "inline-flex", alignItems: "center", gap: 4 }}><Emo e={nextNivel.emoji} size={14} color="#F59E0B80" /> {nextNivel.label}</span> em {nextNivel.dias - diasAtivos} dias
            </div>
          )}
        </div>

        {estado === "a_carregar" && <div style={{ ...cartao, color: "#A09880", fontSize: "0.9em", marginBottom: 20 }}>A carregar o teu programa de convites…</div>}
        {estado === "erro" && (
          <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 20, fontSize: "0.84em", lineHeight: 1.5, background: "#EF444422", color: "#EF4444" }}>
            Não foi possível carregar os convites. Verifica a ligação.{" "}
            <button onClick={onRecarregar} style={{ background: "transparent", border: "none", color: "#F59E0B", fontWeight: 800, cursor: "pointer", fontFamily: "inherit", padding: 0, textDecoration: "underline" }}>Tentar de novo</button>
          </div>
        )}
        {estado === "indisponivel" && (
          <div style={{ padding: "14px 16px", borderRadius: 14, marginBottom: 20, fontSize: "0.86em", lineHeight: 1.6, background: "#F59E0B1F", color: "#F59E0B" }}>
            O programa de convites ainda não está disponível. Quando abrir, o teu código aparece aqui.
          </div>
        )}

        {estado === "ok" && (
          <>
            {/* Código oficial */}
            <div style={{ fontSize: "0.68em", fontWeight: 700, letterSpacing: "0.1em", color: "#9F9582", marginBottom: 10 }}>O TEU CÓDIGO</div>
            {codigo ? (
              <div style={{ ...cartao, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ fontSize: "1.15em", fontWeight: 800, color: "#F59E0B", letterSpacing: "0.12em", wordBreak: "break-all" }}>{codigo}</span>
                <button onClick={() => copiar("codigo", codigo)} style={{ flexShrink: 0, background: "transparent", border: "1px solid #2A2A2A", borderRadius: 8, padding: "6px 12px", color: "#F59E0B", fontSize: "0.78em", cursor: "pointer", fontFamily: "inherit", fontWeight: 700 }}>
                  {copied === "codigo" ? "Copiado!" : "Copiar"}
                </button>
              </div>
            ) : (
              <div style={{ ...cartao, marginBottom: 16 }}>
                <div style={{ fontSize: "0.86em", color: "#A09880", lineHeight: 1.6 }}>{aObter ? "A obter o teu código…" : "Não foi possível obter o teu código. Volta a abrir este ecrã daqui a pouco."}</div>
              </div>
            )}

            {/* Números oficiais (vêm do servidor; nada é calculado aqui) */}
            {saldo && (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                  <Numero rotulo="Convidados" valor={num(saldo.total_convites)} />
                  <Numero rotulo="Convidados que pagaram" valor={num(saldo.total_convidados_pagaram)} cor="#22C55E" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 10 }}>
                  <Numero rotulo="Meses em validação" valor={num(saldo.meses_em_validacao)} cor="#F59E0B" />
                  <Numero rotulo="Meses disponíveis" valor={num(saldo.meses_disponiveis)} cor="#22C55E" />
                  <Numero rotulo="Meses utilizados" valor={num(saldo.meses_utilizados)} />
                </div>
                {Number(saldo.meses_anulados) > 0 && (
                  <div style={{ fontSize: "0.76em", color: "#8A8070", marginBottom: 10 }}>Meses anulados: {num(saldo.meses_anulados)}</div>
                )}
              </>
            )}

            {codigo && (
              <>
                <div style={{ ...cartao, padding: "16px", marginBottom: 16 }}>
                  <div style={{ fontSize: "0.9em", color: "#E8E0D0", lineHeight: 1.6 }}>
                    Convida os teus amigos. Se alguém pagar a KLACO usando o teu link, ganhas 1 mês grátis.
                  </div>
                  <div style={{ marginTop: 10, fontSize: "0.75em", color: "#9F9582", fontFamily: "monospace", wordBreak: "break-all" }}>{link}</div>
                  {onFaq && (
                    <button onClick={onFaq} style={{ marginTop: 10, background: "transparent", border: "none", padding: 0, color: "#F59E0B", fontWeight: 700, fontSize: "0.82em", cursor: "pointer", fontFamily: "inherit" }}>
                      Ver perguntas frequentes
                    </button>
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <button onClick={handleWhatsApp} style={{
                    background: "#25D366", border: "none", borderRadius: 14, padding: "15px", color: "#000", fontWeight: 800, fontSize: "0.95em",
                    cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  }}>
                    <Icone nome="share" size={20} /> Partilhar no WhatsApp
                  </button>
                  <button onClick={() => copiar("msg", msgPartilha)} style={{
                    background: copied === "msg" ? "#22C55E15" : "#0F0F0F", border: `1px solid ${copied === "msg" ? "#22C55E40" : "#2A2A2A"}`,
                    borderRadius: 14, padding: "15px", color: copied === "msg" ? "#22C55E" : "#A09880", fontWeight: 700, fontSize: "0.9em",
                    cursor: "pointer", fontFamily: "inherit",
                  }}>
                    {copied === "msg" ? "Copiado!" : "Copiar mensagem"}
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* Todos os níveis */}
        <div style={{ marginTop: 28 }}>
          <div style={{ fontSize: "0.68em", fontWeight: 700, letterSpacing: "0.1em", color: "#9F9582", marginBottom: 12 }}>
            OS NÍVEIS DA COMUNIDADE
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {NIVEIS.map(n => {
              const atingido = diasAtivos >= n.dias;
              return (
                <div key={n.id} style={{
                  display: "flex", alignItems: "center", gap: 12,
                  background: atingido ? "#0F0F0F" : "transparent",
                  border: `1px solid ${atingido ? "#2A2A2A" : "#111"}`,
                  borderRadius: 12, padding: "12px 14px",
                  opacity: atingido ? 1 : 0.4,
                }}>
                  <Emo e={n.emoji} size={26} color={atingido ? "#F59E0B" : "#8A8070"} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.88em", color: atingido ? "#DDD" : "#8A8070" }}>{n.label}</div>
                    <div style={{ fontSize: "0.7em", color: "#9F9582", marginTop: 2 }}>{n.desc}</div>
                  </div>
                  <div style={{ fontSize: "0.7em", color: atingido ? "#22C55E" : "#333", fontWeight: 700 }}>
                    {atingido ? <Icone nome="check" size={14} sw={3} /> : `${n.dias}d`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── MODAL DE CONQUISTA ────────────────────────────────────────────────────────
function ConquistaModal({ nivel, diasAtivos, inviteCode, onPartilhar, onFechar }) {
  // inviteCode = código oficial gerado pelo servidor (ou vazio se o programa não estiver disponível: link simples).
  const link = inviteCode ? `https://klaco.app/?ref=${inviteCode}` : "https://klaco.app/";
  const handleWhatsApp = () => {
    const msgs = [
      `Dia ${diasAtivos} a gastar com intenção. Sem surpresas no fim do mês. 💪 Experimenta também: ${link}`,
      `${diasAtivos} dias e o dinheiro ainda está no lugar certo. 🔥 Quer saber como? ${link}`,
      `Nível ${nivel.label} desbloqueado. ${diasAtivos} dias a saber exactamente o que posso gastar. ${nivel.emoji} Experimenta: ${link}`,
    ];
    const msg = encodeURIComponent(msgs[Math.floor(Math.random() * msgs.length)]);
    window.open(`https://wa.me/?text=${msg}`, "_blank");
    onFechar();
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
      display: "flex", alignItems: "flex-end", justifyContent: "center",
      zIndex: 200, animation: "slideUp 0.3s ease",
    }}>
      <div style={{
        width: "100%", maxWidth: 480,
        background: "linear-gradient(160deg,#0F0C00,#080808)",
        border: "1px solid rgba(245,158,11,0.3)",
        borderRadius: "24px 24px 0 0",
        padding: "32px 24px 40px",
        textAlign: "center",
      }}>
        <div style={{ marginBottom: 12, animation: "pulse 1.5s infinite" }}><Emo e={nivel.emoji} size={64} color="#F59E0B" /></div>
        <div style={{ fontSize: "0.65em", fontWeight: 700, letterSpacing: "0.14em", color: "#F59E0B80", marginBottom: 6 }}>
          NÍVEL DESBLOQUEADO
        </div>
        <div style={{ fontSize: "1.8em", fontWeight: 800, color: "#F59E0B", marginBottom: 8 }}>{nivel.label}</div>
        <div style={{ fontSize: "0.88em", color: "#A09880", lineHeight: 1.6, marginBottom: 24 }}>{nivel.desc}</div>

        <div style={{ background: "#0A0A0A", border: "1px solid #1A1A1A", borderRadius: 14, padding: "14px", marginBottom: 20 }}>
          <div style={{ fontSize: "0.78em", color: "#8A8070", marginBottom: 4 }}>A TUA CONQUISTA</div>
          <div style={{ fontSize: "0.95em", color: "#E8E0D0", fontWeight: 600 }}>
            {diasAtivos} dia{diasAtivos !== 1 ? "s" : ""} a gastar com intenção
          </div>
          <div style={{ fontSize: "0.82em", color: "#8A8070", marginTop: 4 }}>sem revelar valores · sem culpa · sem surpresas</div>
        </div>

        <div style={{ fontSize: "0.88em", color: "#8A8070", marginBottom: 16, textAlign: "center" }}>
          Partilha a conquista — sem expor o teu dinheiro.
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button onClick={handleWhatsApp} style={{
            background: "#25D366", border: "none", borderRadius: 14, padding: "17px",
            color: "#000", fontWeight: 800, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit",
          }}>
            Partilhar no WhatsApp
          </button>
          <button onClick={onFechar} style={{
            background: "transparent", border: "none", color: "#9F9582",
            fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit", padding: "10px",
          }}>
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}

// ── MODAL CONVITE PÓS-PRIMEIRA-DESPESA ───────────────────────────────────────
function ConviteMomentoModal({ inviteCode, onFechar }) {
  // inviteCode = código oficial gerado pelo servidor (ou vazio se o programa não estiver disponível: link simples, sem promessa).
  const link = inviteCode ? `https://klaco.app/?ref=${inviteCode}` : "https://klaco.app/";

  const handleWhatsApp = () => {
    const msg = encodeURIComponent(
      `Descobri a Klaco — diz-me todos os dias quanto posso gastar, sem culpa. Entra pelo meu convite: ${link}`
    );
    window.open(`https://wa.me/?text=${msg}`, "_blank");
    onFechar();
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)",
      display: "flex", alignItems: "flex-end", justifyContent: "center",
      zIndex: 200, animation: "slideUp 0.3s ease",
    }}>
      <div style={{
        width: "100%", maxWidth: 480,
        background: "#0D0D0D",
        border: "1px solid #1A1A1A",
        borderRadius: "24px 24px 0 0",
        padding: "32px 24px 44px",
      }}>
        {/* Pergunta simples, sem pressão */}
        <div style={{ marginBottom: 16, textAlign: "center" }}><Icone nome="users" size={36} color="#F59E0B" /></div>
        <div style={{ fontSize: "1.2em", fontWeight: 800, color: "#E8E0D0", marginBottom: 10, lineHeight: 1.3 }}>
          Conheces alguém que precisava de saber isto?
        </div>
        <div style={{ fontSize: "0.92em", color: "#8A8070", lineHeight: 1.6, marginBottom: 16 }}>
          A maioria das pessoas não sabe quanto pode gastar hoje. Tu já sabes. Partilha com alguém que importa.
        </div>
        {inviteCode && (
          <div style={{ background: "#0A1A0A", border: "1px solid #22C55E30", borderRadius: 12, padding: "12px 14px", marginBottom: 24, fontSize: "0.82em", color: "#A09880", lineHeight: 1.5 }}>
            Quando essa pessoa nova fizer o primeiro pagamento válido, ganhas <strong style={{ color: "#22C55E" }}>1 mês</strong> (fica primeiro em validação).
          </div>
        )}
        {!inviteCode && <div style={{ marginBottom: 24 }} />}

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button onClick={handleWhatsApp} style={{
            background: "#25D366", border: "none", borderRadius: 14,
            padding: "17px", color: "#000", fontWeight: 800,
            fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit",
          }}>
            Partilhar no WhatsApp
          </button>
          <button onClick={onFechar} style={{
            background: "transparent", border: "none",
            color: "#9F9582", fontSize: "0.88em",
            cursor: "pointer", fontFamily: "inherit", padding: "10px",
          }}>
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}

// ── ADICIONAR ENTRADA (salário extra, 13º, bónus, subsídio) ──────────────────
function AddEntradaScreen({ onSave, onBack }) {
  const [nome, setNome] = useState("");
  const [valor, setValor] = useState("");
  const [valorDisplay, setValorDisplay] = useState("");
  const [data, setData] = useState(todayStr());

  const handleValor = (raw) => {
    const { valor: nv, display } = parseValorInput(raw);
    setValor(nv ? String(nv) : "");
    setValorDisplay(display);
  };

  const atalhos = ["13º mês", "Bónus", "Subsídio de férias", "Subsídio de Natal", "Trabalho extra"];
  const v = parseFloat(valor) || 0;
  const valido = nome.trim().length > 0 && v > 0;

  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Nova entrada</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        <div style={{ fontSize: "0.86em", color: "#8A8070", marginBottom: 20, lineHeight: 1.5 }}>
          Recebeste algo além do salário? Adiciona aqui — entra no que podes gastar este período.
        </div>

        <div style={S.field}>
          <label style={S.label}>O QUE RECEBESTE?</label>
          <input type="text" value={nome} onChange={e => setNome(e.target.value)}
            placeholder="Ex: 13º mês" style={S.input} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
            {atalhos.map(a => (
              <button key={a} onClick={() => setNome(a)}
                style={{ background: nome === a ? "#F59E0B20" : "#0F0F0F", border: `1px solid ${nome === a ? "#F59E0B" : "#1E1E1E"}`, borderRadius: 20, padding: "7px 13px", color: nome === a ? "#F59E0B" : "#8A8070", fontSize: "0.8em", cursor: "pointer", fontFamily: "inherit" }}>
                {a}
              </button>
            ))}
          </div>
        </div>

        <div style={S.field}>
          <label style={S.label}>VALOR (Kz)</label>
          <div style={{ ...S.inputGroup, marginTop: 0 }}>
            <span style={S.currency}>Kz</span>
            <input type="text" inputMode="numeric" value={valorDisplay} onChange={e => handleValor(e.target.value)}
              placeholder="0" style={S.bigInput} />
          </div>
        </div>

        <div style={S.field}>
          <label style={S.label}>DATA</label>
          <input type="date" value={data} onChange={e => setData(e.target.value)} style={S.dateInput} />
        </div>

        <button disabled={!valido}
          onClick={() => onSave({ id: Date.now(), nome: nome.trim(), valor: v, data })}
          style={{ ...S.btn, opacity: valido ? 1 : 0.4 }}>
          Adicionar entrada
        </button>
      </div>
    </div>
  );
}

// ── EDITAR UM MOVIMENTO (despesa ou entrada) ─────────────────────────────────
function EditMovimentoModal({ tipo, item, onSave, onDelete, onClose }) {
  const isDespesa = tipo === "despesa";
  const [nome, setNome] = useState(isDespesa ? item.descricao : item.nome);
  const [valor, setValor] = useState(String(item.valor));
  const [categoria, setCategoria] = useState(item.categoria || "necessidades");
  const [valorDisplay, setValorDisplay] = useState(
    item.valor ? String(item.valor).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ""
  );
  const [data, setData] = useState(item.data || todayStr());
  const handleValor = (raw) => {
    const { valor: nv, display } = parseValorInput(raw);
    setValor(nv ? String(nv) : "");
    setValorDisplay(display);
  };
  const v = parseFloat(String(valor)) || 0;
  const valido = nome.trim().length > 0 && v > 0;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 200, animation: "slideUp 0.25s ease" }}>
      <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "28px 24px 40px", maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#E8E0D0", marginBottom: 20 }}>
          Editar {isDespesa ? "registo" : "entrada"}
        </div>
        <div style={S.field}>
          <label style={S.label}>{isDespesa ? "DESCRIÇÃO" : "NOME"}</label>
          <input type="text" value={nome} onChange={e => setNome(e.target.value)} style={S.input} />
          {/* Sugestões clicáveis — mesmas do ecrã de adicionar, conforme a categoria */}
          {(() => {
            const sugg = isDespesa ? (SUGESTOES[categoria] || []) : (SUGESTOES_ENTRADA || []);
            if (!sugg.length) return null;
            return (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {sugg.slice(0, 8).map(s => (
                  <button key={s.nome} onClick={() => setNome(s.nome)}
                    style={{ display: "flex", alignItems: "center", gap: 4, background: nome === s.nome ? "#1A1400" : "#0D0D0D", border: `1px solid ${nome === s.nome ? "#F59E0B" : "#1E1E1E"}`, borderRadius: 20, padding: "6px 12px", cursor: "pointer", fontFamily: "inherit", fontSize: "0.8em", color: nome === s.nome ? "#F59E0B" : "#A09880" }}>
                    <Emo e={s.emoji} size={15} color="currentColor" /> {s.nome}
                  </button>
                ))}
              </div>
            );
          })()}
        </div>
        <div style={S.field}>
          <label style={S.label}>VALOR (Kz)</label>
          <div style={{ ...S.inputGroup, marginTop: 0 }}>
            <span style={S.currency}>Kz</span>
            <input type="text" inputMode="numeric" value={valorDisplay} onChange={e => handleValor(e.target.value)}
              placeholder="0" style={S.bigInput} />
          </div>
        </div>
        {isDespesa && (
          <div style={S.field}>
            <label style={S.label}>CATEGORIA</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CATS.map(c => (
                <button key={c.id} onClick={() => setCategoria(c.id)}
                  style={{ display: "flex", alignItems: "center", gap: 12, background: categoria === c.id ? "#141414" : "transparent", border: `1px solid ${categoria === c.id ? c.color : "#1E1E1E"}`, borderRadius: 12, padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                  <Emo e={c.emoji} size={22} color={c.color} />
                  <span style={{ flex: 1, color: categoria === c.id ? "#E8E0D0" : "#8A8070", fontWeight: categoria === c.id ? 700 : 500, fontSize: "0.92em" }}>{c.label}</span>
                  {categoria === c.id && <Icone nome="check" size={16} color={c.color} sw={3} />}
                </button>
              ))}
            </div>
          </div>
        )}
        <div style={S.field}>
          <label style={S.label}>DATA</label>
          <input type="date" value={data} onChange={e => setData(e.target.value)} style={S.dateInput} />
        </div>
        <button disabled={!valido}
          onClick={() => { onSave(isDespesa ? { descricao: nome.trim(), valor: v, data, categoria } : { nome: nome.trim(), valor: v, data }); onClose(); }}
          style={{ ...S.btn, opacity: valido ? 1 : 0.4, marginBottom: 10 }}>
          Guardar
        </button>
        <button onClick={() => { onDelete(); onClose(); }}
          style={{ width: "100%", background: "transparent", border: "1px solid #EF444440", borderRadius: 14, padding: "14px", color: "#EF4444", fontWeight: 700, fontSize: "0.9em", cursor: "pointer", fontFamily: "inherit", marginBottom: 8 }}>
          Apagar
        </button>
        <button onClick={onClose}
          style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit", padding: "6px" }}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

// ── TODAS AS DESPESAS ────────────────────────────────────────────────────────
function AllDespesasScreen({ despesas, onEdit, onDelete, onBack }) {
  const [editing, setEditing] = useState(null);
  const total = despesas.reduce((s, d) => s + d.valor, 0);
  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Todas as despesas</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        <div style={{ background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 14, padding: "16px", marginBottom: 18, textAlign: "center" }}>
          <div style={{ fontSize: "0.75em", color: "#8A8070", marginBottom: 4 }}>TOTAL GASTO</div>
          <div style={{ fontSize: "1.6em", fontWeight: 800, color: "#EF4444" }}>{fmtKz(total)}</div>
          <div style={{ fontSize: "0.78em", color: "#9F9582", marginTop: 2 }}>{despesas.length} despesa{despesas.length !== 1 ? "s" : ""}</div>
        </div>
        {despesas.length === 0 ? (
          <div style={{ textAlign: "center", color: "#9F9582", fontSize: "0.9em", padding: "40px 0" }}>Ainda não registaste despesas.</div>
        ) : (
          (() => {
            // Agrupar por data (mais recente primeiro)
            const grupos = {};
            [...despesas].forEach(d => { (grupos[d.data] = grupos[d.data] || []).push(d); });
            const datas = Object.keys(grupos).sort((a, b) => b.localeCompare(a));
            const fmtData = (iso) => {
              try {
                const hoje = todayStr();
                const ontem = (() => { const x = new Date(); x.setDate(x.getDate() - 1); return x.toISOString().split("T")[0]; })();
                if (iso === hoje) return "Hoje";
                if (iso === ontem) return "Ontem";
                const [a, m, dia] = iso.split("-");
                const meses = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
                return `${parseInt(dia,10)} ${meses[parseInt(m,10)-1]} ${a}`;
              } catch (e) { return iso; }
            };
            return datas.map(dataIso => {
              const itens = grupos[dataIso];
              const totalDia = itens.reduce((s, d) => s + d.valor, 0);
              return (
                <div key={dataIso} style={{ marginBottom: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, paddingBottom: 6, borderBottom: "1px solid #1A1A1A" }}>
                    <span style={{ fontSize: "0.8em", fontWeight: 700, color: "#C8C0B0", textTransform: "capitalize" }}>{fmtData(dataIso)}</span>
                    <span style={{ fontSize: "0.78em", color: "#8A8070" }}>{fmtKz(totalDia)}</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {itens.map(d => {
                      const cat = CATS.find(c => c.id === d.categoria);
                      return (
                        <button key={d.id} onClick={() => setEditing(d)}
                          style={{ ...S.expenseRow, cursor: "pointer", textAlign: "left", width: "100%", fontFamily: "inherit" }}>
                          <span style={S.expEmoji}><Emo e={cat?.emoji} size={20} color={cat?.color} /></span>
                          <div style={{ flex: 1 }}>
                            <div style={S.expDesc}>{d.descricao}</div>
                            <div style={S.expDate}>{cat?.label}</div>
                          </div>
                          <div style={{ color: "#EF4444", fontWeight: 600 }}>-{fmtKz(d.valor)}</div>
                          <Icone nome="pencil" size={14} color="#9F9582" style={{ marginLeft: 8 }} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            });
          })()
        )}
      </div>
      {editing && (
        <EditMovimentoModal tipo="despesa" item={editing}
          onSave={(dados) => onEdit(editing.id, dados)}
          onDelete={() => onDelete(editing.id)}
          onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

// ── TODAS AS ENTRADAS ────────────────────────────────────────────────────────
function AllEntradasScreen({ entradas, onEdit, onDelete, onBack, onAdd }) {
  const [editing, setEditing] = useState(null);
  const total = entradas.reduce((s, e) => s + e.valor, 0);
  return (
    <div style={S.screen}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={S.screenTitle}>Todas as entradas</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px" }}>
        <div style={{ background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 14, padding: "16px", marginBottom: 18, textAlign: "center" }}>
          <div style={{ fontSize: "0.75em", color: "#8A8070", marginBottom: 4 }}>TOTAL DE ENTRADAS EXTRA</div>
          <div style={{ fontSize: "1.6em", fontWeight: 800, color: "#22C55E" }}>{fmtKz(total)}</div>
          <div style={{ fontSize: "0.78em", color: "#9F9582", marginTop: 2 }}>{entradas.length} entrada{entradas.length !== 1 ? "s" : ""}</div>
        </div>
        {entradas.length === 0 ? (
          <div style={{ textAlign: "center", color: "#9F9582", fontSize: "0.9em", padding: "40px 0" }}>Ainda não tens entradas extra.</div>
        ) : (
          (() => {
            const grupos = {};
            [...entradas].forEach(e => { const k = e.data || "—"; (grupos[k] = grupos[k] || []).push(e); });
            const datas = Object.keys(grupos).sort((a, b) => b.localeCompare(a));
            const fmtData = (iso) => {
              try {
                const hoje = todayStr();
                const ontem = (() => { const x = new Date(); x.setDate(x.getDate() - 1); return x.toISOString().split("T")[0]; })();
                if (iso === hoje) return "Hoje";
                if (iso === ontem) return "Ontem";
                const [a, m, dia] = iso.split("-");
                const meses = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
                return `${parseInt(dia,10)} ${meses[parseInt(m,10)-1]} ${a}`;
              } catch (e) { return iso; }
            };
            return (
              <div style={{ marginBottom: 16 }}>
                {datas.map(dataIso => (
                  <div key={dataIso} style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: "0.8em", fontWeight: 700, color: "#C8C0B0", marginBottom: 8, paddingBottom: 6, borderBottom: "1px solid #1A1A1A", textTransform: "capitalize" }}>{fmtData(dataIso)}</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {grupos[dataIso].map(e => (
                        <button key={e.id || e.nome} onClick={() => setEditing(e)}
                          style={{ ...S.expenseRow, cursor: "pointer", textAlign: "left", width: "100%", fontFamily: "inherit" }}>
                          <span style={S.expEmoji}><Icone nome="arrowin" size={20} color="#22C55E" /></span>
                          <div style={{ flex: 1 }}>
                            <div style={S.expDesc}>{e.nome}</div>
                          </div>
                          <div style={{ color: "#22C55E", fontWeight: 600 }}>+{fmtKz(e.valor)}</div>
                          <Icone nome="pencil" size={14} color="#9F9582" style={{ marginLeft: 8 }} />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()
        )}
        <button onClick={onAdd} style={{ ...S.btn }}>+ Adicionar entrada</button>
      </div>
      {editing && (
        <EditMovimentoModal tipo="entrada" item={editing}
          onSave={(dados) => onEdit(editing.id, dados)}
          onDelete={() => onDelete(editing.id)}
          onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

// Extrai os campos da assinatura do perfil (Supabase) para o estado local.
// Usado no login E no carregamento inicial, para dar o mesmo resultado nos dois.
function infoAssinatura(perfil) {
  return {
    estadoConta: perfil?.estado || "trial",
    acessoAte: perfil?.acesso_ate || null,
    planoAtivo: perfil?.plano || null,
    trialInicio: perfil?.trial_inicio || null, // fonte OFICIAL do início do trial (servidor)
  };
}

// ── APP ROOT ──────────────────────────────────────────────────────────────────
const TRIAL_DAYS = 7;

// Modal "Parabéns, tens acesso" — aparece quando o pagamento é confirmado
function ParabensPagamentoModal({ plano, acessoAte, onFechar }) {
  const nomePlano = plano === "anual" ? "1 ano inteiro" : plano === "mensal" ? "1 mês" : "o teu plano";
  const fmtD = (iso) => { try { const [a,m,d]=iso.split("-"); return `${d}/${m}/${a}`; } catch(e){ return iso; } };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 300, padding: 24, animation: "slideUp 0.25s ease" }}>
      <div style={{ width: "100%", maxWidth: 380, background: "#0D0D0D", border: "1px solid #22C55E", borderRadius: 24, padding: "32px 24px", textAlign: "center" }}>
        <div style={{ marginBottom: 12 }}><Icone nome="award" size={52} color="#F59E0B" /></div>
        <div style={{ fontSize: "1.3em", fontWeight: 800, color: "#E8E0D0", marginBottom: 10 }}>Parabéns!</div>
        <p style={{ color: "#A09880", fontSize: "0.95em", lineHeight: 1.6, marginBottom: 8 }}>
          O teu pagamento foi confirmado. Agora tens acesso à Klaco por <b style={{ color: "#22C55E" }}>{nomePlano}</b>.
        </p>
        {acessoAte && (
          <p style={{ color: "#8A8070", fontSize: "0.82em", marginBottom: 24 }}>Válido até {fmtD(acessoAte)}</p>
        )}
        <button onClick={onFechar} style={S.btn}>Continuar</button>
      </div>
    </div>
  );
}


// ── CONSENTIMENTO DE NOTIFICAÇÕES (aparece uma vez, após o 1º número) ─────────
// Confirmação do pagamento quando o ciclo chega ao fim. Só depois de confirmar é que o novo salário
// entra (uma única vez) e o que sobrou passa para o período seguinte, na mesma categoria.
function ConfirmarPagamentoModal({ fin, salarioAnterior, diaPagamento, onConfirmar, onAdiar }) {
  const sugestao = mesSeguinte(fin.fim, diaPagamento || Number(fin.fim.slice(8, 10)));
  const [valor, setValor] = useState(salarioAnterior ? String(salarioAnterior) : "");
  const [display, setDisplay] = useState(salarioAnterior ? String(salarioAnterior).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "");
  const [proximo, setProximo] = useState(sugestao);
  const handleInput = (raw) => {
    const { valor: nv, display: disp } = parseValorInput(raw);
    setValor(nv ? String(nv) : "");
    setDisplay(disp);
  };
  const dataFmt = (iso) => { try { return new Date(iso + "T00:00:00").toLocaleDateString("pt-PT", { day: "numeric", month: "long" }); } catch (e) { return iso; } };
  const valido = !!valor && parseInt(valor) > 0 && !!soData(proximo) && proximo > fin.fim;
  return (
    <div style={S.modalOverlay}>
      <div style={S.modalCard}>
        <div style={{ textAlign: "center", marginBottom: 12 }}><Sol size={44} /></div>
        <div style={{ ...S.logo, fontSize: "1.15em", textAlign: "center", marginBottom: 8 }}>
          {fin.aguardaPrimeiroPagamento ? "O teu primeiro pagamento já chegou?" : "Já recebeste o teu pagamento?"}
        </div>
        <p style={{ fontSize: "0.9em", color: "#A09880", lineHeight: 1.6, textAlign: "center", marginBottom: 18 }}>
          {fin.porConfirmar > 1
            ? `Tens ${fin.porConfirmar} pagamentos por confirmar. Este é o de ${dataFmt(fin.fim)}.`
            : `Estava previsto para ${dataFmt(fin.fim)}.`}{" "}
          Confirma quanto recebeste. O que sobrou do período anterior continua contigo, na mesma categoria.
        </p>
        <div style={S.label}>QUANTO RECEBESTE</div>
        <div style={S.inputGroup}>
          <span style={S.currency}>Kz</span>
          <input type="text" inputMode="numeric" value={display}
            onChange={e => handleInput(e.target.value)} placeholder="0" style={S.bigInput} />
        </div>
        <div style={{ ...S.label, marginTop: 16 }}>DATA DO PRÓXIMO PAGAMENTO</div>
        <input type="date" value={proximo} min={fin.fim} onChange={e => setProximo(e.target.value)} style={S.dateInput} />
        {!!soData(proximo) && proximo <= fin.fim && (
          <div style={{ fontSize: "0.82em", color: "#EF4444", marginTop: 8 }}>A data tem de ser depois de {dataFmt(fin.fim)}</div>
        )}
        <button disabled={!valido} onClick={() => onConfirmar(parseInt(valor), proximo)}
          style={{ ...S.btn, marginTop: 20, opacity: valido ? 1 : 0.4 }}>
          Confirmar que recebi
        </button>
        <button onClick={onAdiar}
          style={{ width: "100%", background: "transparent", border: "none", color: "#BDB3A0", fontSize: 14, cursor: "pointer", fontFamily: "inherit", marginTop: 12, padding: 6 }}>
          Ainda não recebi
        </button>
      </div>
    </div>
  );
}

function ConfirmarSalarioModal({ salarioAnterior, onConfirmar }) {
  const [valor, setValor] = useState(String(salarioAnterior || ""));
  const [display, setDisplay] = useState(salarioAnterior ? String(salarioAnterior).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "");
  const handleInput = (raw) => {
    const { valor: nv, display: disp } = parseValorInput(raw);
    setValor(nv ? String(nv) : "");
    setDisplay(disp);
  };
  return (
    <div style={S.modalOverlay}>
      <div style={S.modalCard}>
        <div style={{ textAlign: "center", marginBottom: 12 }}><Sol size={44} /></div>
        <div style={{ ...S.logo, fontSize: "1.15em", textAlign: "center", marginBottom: 8 }}>Novo pagamento chegou</div>
        <p style={{ fontSize: "0.9em", color: "#A09880", lineHeight: 1.6, textAlign: "center", marginBottom: 20 }}>
          Quanto recebeste desta vez? Confirma ou ajusta, para o teu número do dia ficar certo.
        </p>
        <div style={S.inputGroup}>
          <span style={S.currency}>Kz</span>
          <input autoFocus type="text" inputMode="numeric" value={display}
            onChange={e => handleInput(e.target.value)} placeholder="0" style={S.bigInput} />
        </div>
        <button
          disabled={!valor || parseInt(valor) <= 0}
          onClick={() => onConfirmar(parseInt(valor))}
          style={{ ...S.btn, marginTop: 20, opacity: valor && parseInt(valor) > 0 ? 1 : 0.4 }}>
          Confirmar rendimento
        </button>
        <button onClick={() => onConfirmar(salarioAnterior)}
          style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.83em", cursor: "pointer", fontFamily: "inherit", marginTop: 10 }}>
          Recebi o mesmo de sempre
        </button>
      </div>
    </div>
  );
}

// ── CONVITE A PARTILHAR NO INSTAGRAM — aparece só para quem dá 4 ou 5 estrelas ──
function PartilharInstagramModal({ onFechar }) {
  const [copiado, setCopiado] = useState(false);
  const INSTAGRAM_KLACO = "https://www.instagram.com/klacoapp?stkn=MThjbHhxZmh6emQ1Zg%3D%3D&utm_source=qr";
  const legendaSugerida = "A Klaco está a ajudar-me a saber todos os dias quanto posso gastar sem culpa. 🌅 @klacoapp";

  const handleCopiar = () => {
    try { navigator.clipboard.writeText(legendaSugerida); } catch (e) {}
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };
  const handleAbrirInstagram = () => {
    window.open(INSTAGRAM_KLACO, "_blank");
    onFechar();
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 200, animation: "slideUp 0.25s ease" }}>
      <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "28px 24px 40px" }}>
        <div style={{ marginBottom: 10 }}><Icone nome="camera" size={40} color="#F59E0B" /></div>
        <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#E8E0D0", marginBottom: 8 }}>Que bom que estás a gostar!</div>
        <p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 20 }}>
          Partilha a tua experiência e marca-nos: <span style={{ color: "#F59E0B", fontWeight: 700 }}>@klacoapp</span>
        </p>

        <div style={{ background: "#141414", border: "1px solid #222", borderRadius: 14, padding: "14px 16px", marginBottom: 18, fontSize: "0.85em", color: "#C8C0B0", lineHeight: 1.6 }}>
          "{legendaSugerida}"
        </div>

        <button onClick={handleCopiar}
          style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "14px", color: copiado ? "#22C55E" : "#E8E0D0", fontWeight: 700, fontSize: "0.92em", cursor: "pointer", fontFamily: "inherit", marginBottom: 10 }}>
          {copiado ? "Legenda copiada" : "Copiar legenda"}
        </button>

        <button onClick={handleAbrirInstagram} style={{ ...S.btn, marginBottom: 10 }}>
          Abrir Instagram da Klaco
        </button>

        <button onClick={onFechar}
          style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit" }}>
          Agora não
        </button>
      </div>
    </div>
  );
}

function AvaliacaoModal({ onEnviar, onFechar, avaliacaoAnterior }) {
  const [estrelas, setEstrelas] = useState(avaliacaoAnterior?.estrelas || 0);
  const [hover, setHover] = useState(0);
  const [texto, setTexto] = useState(avaliacaoAnterior?.texto || "");

  return (
    <div style={S.modalOverlay}>
      <div style={S.modalCard}>
        {onFechar && (
          <button onClick={onFechar}
            style={{ position: "absolute", top: 16, right: 16, background: "transparent", border: "none", color: "#8A8070", fontSize: "1.3em", cursor: "pointer", fontFamily: "inherit", lineHeight: 1 }}><Icone nome="x" size={20} /></button>
        )}
        <div style={{ textAlign: "center", marginBottom: 10 }}><Sol size={40} /></div>
        <div style={{ ...S.logo, fontSize: "1.1em", textAlign: "center", marginBottom: 8 }}>
          Estás a gostar da Klaco?
        </div>
        <p style={{ fontSize: "0.86em", color: "#A09880", lineHeight: 1.5, textAlign: "center", marginBottom: 20 }}>
          A tua opinião ajuda-nos a melhorar. Leva só um segundo.
        </p>

        {/* Estrelas */}
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 20 }}>
          {[1,2,3,4,5].map(n => (
            <button key={n}
              onClick={() => setEstrelas(n)}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: "2.1em", lineHeight: 1, padding: 2, fontFamily: "inherit", transition: "transform 0.1s", transform: (hover || estrelas) >= n ? "scale(1.1)" : "scale(1)" }}>
              <Icone nome={(hover || estrelas) >= n ? "starFull" : "star"} size={34} color={(hover || estrelas) >= n ? "#F59E0B" : "#4A4438"} />
            </button>
          ))}
        </div>

        {/* Texto opcional */}
        <textarea
          value={texto}
          onChange={e => setTexto(e.target.value)}
          placeholder="Queres dizer mais alguma coisa? (opcional)"
          rows={3}
          style={{ width: "100%", background: "#0A0A0A", border: "1px solid #1E1E1E", borderRadius: 12, padding: "12px 14px", color: "#DDD", fontSize: "0.88em", fontFamily: "inherit", resize: "none", marginBottom: 18, lineHeight: 1.5 }}
        />

        <button
          disabled={estrelas === 0}
          onClick={() => onEnviar({ estrelas, texto: texto.trim(), data: todayStr() })}
          style={{ ...S.btn, opacity: estrelas > 0 ? 1 : 0.4 }}>
          Enviar avaliação
        </button>
        {onFechar && (
          <button onClick={onFechar}
            style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.83em", cursor: "pointer", fontFamily: "inherit", marginTop: 10 }}>
            Agora não
          </button>
        )}
      </div>
    </div>
  );
}

const INIT = {
  conta: false,        // true depois de criar conta / entrar
  email: "",
  setup: false,
  salario: 0,
  dataRecebimento: todayStr(),
  proximoPagamento: addMonths(todayStr(), 1),
  pct: { ...DEFAULT_PCT },
  despesas: [],
  objectivos: [],
  setupDate: null,
  nome: "",
  entradasExtra: [], // 13º, bónus, subsídios: [{ nome, valor, data }]
  semEntradaInicial: false, // true = começou agora, só tem pagamento futuro
  inviteCode: "",   // campo antigo mantido por compatibilidade; já não é usado (o código oficial vem do servidor)
  inviteCount: 0,
  conquistaMostrada: false,
  conviteDiasMostrados: [],
  notifLembrete: false,      // consentimento: lembrete diário
  notifNovidades: false,     // consentimento: novidades e promoções
  notifPerguntado: false,    // já mostrámos o cartão de consentimento?
  dicaRegistoMostrada: false, // já mostrámos a dica "regista para o número ficar certo"?
  avaliacaoTrialFeita: false, // já pedimos avaliação uma vez durante o trial?
  ultimaAvaliacao: null,      // { estrelas, texto, data } da última avaliação enviada
  convitePartilhaInstagramVisto: false, // já viu o convite p/ partilhar no Instagram (4-5 estrelas)?
  ultimoPedidoAvaliacao: null, // data do último pedido (para espaçar depois do trial)
  etiquetasCustom: {}, // descrições personalizadas por categoria: { necessidades: ["..."], ... }
  planoEscolhido: "anual",    // plano que escolheu no ecrã de pagamento
  rendimentoVariavel: false,  // true se o salário muda de mês para mês
  periodoSalarioConfirmado: null, // qual dataRecebimento já teve o salário confirmado
  pin: null,                  // PIN de 4 dígitos (proteção local do acesso)
  biometriaAtiva: false,      // a pessoa ativou entrar por biometria?
  estadoConta: "trial",       // estado no servidor: trial | ativo | expirado
  trialInicio: null,          // início do trial vindo do servidor (perfis.trial_inicio) — fonte oficial
  acessoAte: null,            // data até quando o acesso pago é válido
  planoAtivo: null,           // mensal | anual (quando pago)
  parabensPagamentoVisto: false, // já mostrou o "Parabéns, tens acesso"?
  revisaoFinanceira: 0,       // revisão financeira conhecida (vem do servidor; protege contra gravações antigas)
  guiasVisualizados: {},      // guias e novidades já vistos: { "<guia>": <versão vista> }
};

// ── PAINEL DE ADMINISTRAÇÃO ────────────────────────────────────────────────────
// ── Painel de administração ───────────────────────────────────────────────────────────────────────
// Tudo vem das RPC oficiais (a autorização é do servidor); pesquisa, filtros e paginação são do servidor e nunca se
// carregam todos os utilizadores de uma vez. O painel não confirma pagamentos, não faz reembolsos, não atribui
// recompensas nem altera o acesso: só consulta e resolve ocorrências de anulação elegíveis.
const ADM_LIMITE = 20;
const CONDICOES_FILTRO = ["todos", ...CONDICOES_ACESSO, "pagamento_pendente"];
// Resposta de uma RPC administrativa → { dados } ou { erro }. Um erro do servidor nunca vira «sucesso».
function admResposta(r) {
  if (!r || r.semSessao) return { erro: "A tua sessão terminou. Entra de novo." };
  if (!r.ok) {
    if (r.rede) return { erro: "Sem ligação ao servidor. Tenta de novo." };
    if (r.codigo === "42501" || /permiss|autoriz|admin/i.test(r.erro || "")) return { erro: "Sem permissão de administrador." };
    return { erro: r.erro || "O servidor recusou o pedido." };
  }
  const d = objetoOuNulo(r.dados);
  if (!d) return { erro: "Resposta inesperada do servidor." };
  if (d.ok === false || d.sucesso === false) return { erro: d.mensagem || d.erro || d.codigo || "O servidor recusou o pedido." };
  return { dados: d };
}
const primeiraLista = (d, chaves) => { for (const k of chaves) { if (Array.isArray(d && d[k])) return d[k]; } return Array.isArray(d) ? d : []; };
const ROTULOS_CHAVE = {
  id: "ID", nome: "Nome", email: "E-mail", telefone: "Telefone", condicao: "Condição", acesso_valido: "Acesso válido", estado_registado: "Estado registado",
  is_admin: "Administrador", plano: "Plano", data_referencia: "Data de referência (Angola)", trial_inicio: "Início do teste", dias_trial_decorridos: "Dias de teste decorridos",
  acesso_ate: "Acesso até", total_pagamentos_aprovados: "Pagamentos aprovados", total_pagamentos_pendentes: "Pagamentos pendentes", tem_pagamento_pendente: "Tem pagamento pendente",
  ultimo_pagamento_confirmado_em: "Último pagamento confirmado", ultimo_consumo_recompensa_em: "Último consumo de recompensa", ultimo_acesso_recompensa_ate: "Último acesso por recompensa até",
  referencia_numero: "Referência", entidade: "Entidade", estado: "Estado", valor: "Valor", moeda: "Moeda", origem: "Origem", criado_em: "Criado em", confirmado_em: "Confirmado em", expira_em: "Expira em",
  motivo: "Motivo", ocorrencia_id: "Ocorrência", codigo_convite: "Código", resolvido_em: "Resolvido em",
};
const PALAVRAS_ACENTO = { codigo: "código", codigos: "códigos", descricao: "descrição", condicao: "condição", validacao: "validação", referencia: "referência", ocorrencia: "ocorrência",
  ocorrencias: "ocorrências", resolucao: "resolução", anulacao: "anulação", atribuicao: "atribuição", utilizacao: "utilização", tecnica: "técnica", tecnico: "técnico", numero: "número",
  periodo: "período", periodos: "períodos", mes: "mês", disponivel: "disponível", disponiveis: "disponíveis", ultimo: "último", ultima: "última", configuracao: "configuração",
  paginacao: "paginação", motivo: "motivo", analise: "análise", frequencia: "frequência", subscricao: "subscrição", ativo: "activo", ativa: "activa", entrada: "entrada" };
const rotuloChave = (k) => ROTULOS_CHAVE[k] || String(k).split("_").map(w => PALAVRAS_ACENTO[w] || w).join(" ").replace(/^./, c => c.toUpperCase());
// Tradução (só apresentação) dos estados técnicos devolvidos pelo servidor; os valores internos não mudam.
const TRAD_VALOR = { pendente: "Pendente", aprovado: "Aprovado", rejeitado: "Rejeitado", pago: "Pago", expirado: "Expirado", falhado: "Falhou", cancelado: "Cancelado",
  em_validacao: "Em validação", disponivel: "Disponível", utilizada: "Utilizada", anulada: "Anulada", bai_paga: "BAI Paga", manual: "Histórico manual",
  historico_nao_classificado: "Histórico anterior à integração", mensal: "Mensal", anual: "Anual" };
const trad = (v) => (typeof v === "string" && TRAD_VALOR[v]) || v;
const TRAD_ESTADO_REGISTADO = { trial: "Teste", ativo: "Activo", expirado: "Expirado" };
// Chaves técnicas (identificadores e propriedades internas) que não se apresentam directamente.
const CHAVE_TECNICA = /^(id|uuid|ok|sucesso|condicao_disponivel|paginacao|versao|metadata|raw|merchant_transaction_id)$|(_id|_uuid)$/;
// Data de início da subscrição: só se o backend a devolver (chave com «inicio/desde» + subscrição/plano/acesso). Nunca se deduz.
const inicioSubscricao = (...objs) => {
  for (const o of objs) {
    if (!o || typeof o !== "object") continue;
    for (const nivel of [o, ...Object.values(o).filter(v => v && typeof v === "object" && !Array.isArray(v))]) {
      const k = Object.keys(nivel).find(c => /^(inicio|desde)_(da_)?(subscri|plano|acesso)|^(subscri|plano|acesso)\w*_(inicio|desde)$/.test(c) && typeof nivel[c] === "string" && nivel[c]);
      if (k) return nivel[k];
    }
  }
  return null;
};
const humano = (v) => { const t = trad(v); return (typeof t === "string" && t) ? (t === v ? t.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()) : t) : "—"; };
// Procura um valor simples no objecto ou num sub-objecto directo (sem inventar campos).
const buscar = (d, k) => {
  if (!d || typeof d !== "object") return undefined;
  if (d[k] !== undefined && d[k] !== null && typeof d[k] !== "object") return d[k];
  for (const v of Object.values(d)) { if (v && typeof v === "object" && !Array.isArray(v) && v[k] !== undefined && v[k] !== null && typeof v[k] !== "object") return v[k]; }
  return undefined;
};
const buscarLista = (d, nomes) => {
  if (!d || typeof d !== "object") return [];
  for (const n of nomes) { if (Array.isArray(d[n])) return d[n]; }
  for (const v of Object.values(d)) { if (v && typeof v === "object" && !Array.isArray(v)) for (const n of nomes) { if (Array.isArray(v[n])) return v[n]; } }
  return [];
};
function valorGenerico(k, v) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (k === "condicao" && ROTULO_CONDICAO[v]) return ROTULO_CONDICAO[v];
  if (k === "estado_registado" && TRAD_ESTADO_REGISTADO[v]) return TRAD_ESTADO_REGISTADO[v];
  if (/^(estado(_.+)?|origem|plano)$/.test(k) && TRAD_VALOR[v]) return TRAD_VALOR[v];
  if (typeof v === "number") return /valor|montante|bruto/i.test(k) ? fmtValorKz(v) : String(v);
  if (typeof v === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDataHoraLuanda(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return fmtDataLuandaCurta(v);
    return v;
  }
  return null; // objecto/lista: tratado por quem chama
}
// Mostra qualquer objecto devolvido pelo servidor como linhas «rótulo: valor» (sem inventar campos).
// Indicadores do programa de convites organizados por tema (convites, meses de recompensa, pagamentos, outros).
// Usa só as chaves que o servidor devolve; nada é calculado nem inventado.
const GRUPOS_INDICADORES = [
  ["CONVITES", /convites|codigos|convidados/],
  ["MESES DE RECOMPENSA", /valida|disponiv|utiliz|anulad|mes/],
  ["PAGAMENTOS ASSOCIADOS", /valor|bruto|pagamento/],
];
function agruparIndicadores(obj) {
  const grupos = GRUPOS_INDICADORES.map(([t]) => [t, {}]); const outros = {};
  Object.entries(obj).forEach(([k, v]) => {
    const i = GRUPOS_INDICADORES.findIndex(([, r]) => r.test(k));
    if (i >= 0) grupos[i][1][k] = v; else outros[k] = v;
  });
  if (Object.keys(outros).length) grupos.push(["OUTROS", outros]);
  return grupos.filter(([, o]) => Object.keys(o).length > 0);
}
function ListaCampos({ obj, profundidade = 0, omitir = [] }) {
  if (!obj || typeof obj !== "object") return null;
  const entradas = Object.entries(obj).filter(([k]) => !omitir.includes(k) && !CHAVE_TECNICA.test(k));
  return (
    <div>
      {entradas.map(([k, v]) => {
        const simples = valorGenerico(k, v);
        if (simples !== null) {
          return (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", borderBottom: "1px solid #161616", fontSize: "0.82em" }}>
              <span style={{ color: "#8A8070" }}>{rotuloChave(k)}</span>
              <span style={{ color: "#E8E0D0", fontWeight: 600, textAlign: "right", wordBreak: "break-all" }}>{simples}</span>
            </div>
          );
        }
        if (profundidade >= 2) return null;
        const itens = Array.isArray(v) ? v.slice(0, 20) : null;
        return (
          <div key={k} style={{ marginTop: 10 }}>
            <div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", marginBottom: 4 }}>{rotuloChave(k).toUpperCase()}{Array.isArray(v) ? ` (${v.length})` : ""}</div>
            {itens ? (itens.length === 0 ? <div style={{ fontSize: "0.8em", color: "#8A8070" }}>Sem registos.</div>
              : itens.map((it, n) => <div key={n} style={{ background: "#0A0A0A", border: "1px solid #161616", borderRadius: 10, padding: "6px 10px", marginBottom: 6 }}>
                  {it && typeof it === "object" ? <ListaCampos obj={it} profundidade={profundidade + 1} /> : <span style={{ fontSize: "0.82em", color: "#E8E0D0" }}>{String(it)}</span>}
                </div>))
              : <div style={{ paddingLeft: 8, borderLeft: "2px solid #1E1E1E" }}><ListaCampos obj={v} profundidade={profundidade + 1} /></div>}
          </div>
        );
      })}
    </div>
  );
}
const COR_ESTADO_PAG = { pendente: "#F59E0B", aprovado: "#22C55E", pago: "#22C55E", rejeitado: "#EF4444", expirado: "#EF4444", falhado: "#EF4444", cancelado: "#EF4444" };

function AdminScreen({ onBack, onGuia }) {
  const [aba, setAba] = useState("utilizadores");   // utilizadores | pagamentos | convites | notificacoes
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const [msg, setMsg] = useState(null);             // { tipo: "ok" | "erro", texto }

  // ── Utilizadores (pesquisa, filtro e paginação no servidor) ──
  const [pesquisa, setPesquisa] = useState("");
  const [pesquisaAplicada, setPesquisaAplicada] = useState("");
  const [condicao, setCondicao] = useState("todos");
  const [lista, setLista] = useState({ estado: "a_carregar", itens: [], resumo: null, mais: false, erro: null });
  const seqUtil = useRef(0);
  const [selecionado, setSelecionado] = useState(null);
  const [detalhe, setDetalhe] = useState({ estado: "a_carregar", dados: null, erro: null });
  const [classificacao, setClassificacao] = useState(null);

  // ── Pagamentos ──
  const [pagFiltro, setPagFiltro] = useState({ estado: "todos", origem: "todos", utilizador: null }); // utilizador: { id, nome }
  const [pags, setPags] = useState({ estado: "a_carregar", itens: [], mais: false, erro: null });
  const seqPag = useRef(0);

  // ── Convites ──
  const [convEstado, setConvEstado] = useState("todos");
  const [conv, setConv] = useState({ estado: "a_carregar", dados: null, erro: null, itens: [], mais: false });
  const seqConv = useRef(0);
  const [resolver, setResolver] = useState(null);   // { ocorrencia, motivo, aEnviar }

  // ── Notificações (monitorização, falhas e auditoria do motor; só consulta e reactivar) ──
  const [nSub, setNSub] = useState("monitorizacao");   // monitorizacao | falhas | auditoria
  const [nMon, setNMon] = useState({ estado: "a_carregar", dados: null, erro: null });
  const [falEstado, setFalEstado] = useState("todos"); // todos (null) | pendente | requer_revisao | resolvida
  const [fal, setFal] = useState({ estado: "a_carregar", itens: [], mais: false, erro: null });
  const [audUtil, setAudUtil] = useState(null);        // { id, nome } | null = todos
  const [aud, setAud] = useState({ estado: "a_carregar", itens: [], mais: false, erro: null });
  const [reactivar, setReactivar] = useState(null);    // { id, nome, aEnviar, erro }
  const seqMon = useRef(0); const seqFal = useRef(0); const seqAud = useRef(0);

  const paginaDe = (d, itens, offset) => {
    const pg = d && d.paginacao && typeof d.paginacao === "object" ? d.paginacao : null;
    if (pg && typeof pg.tem_mais === "boolean") return pg.tem_mais;
    if (pg && Number.isFinite(Number(pg.total))) return offset + itens.length < Number(pg.total);
    return itens.length >= ADM_LIMITE; // sem informação: oferece «mostrar mais» enquanto a página vier cheia
  };

  const carregarUtilizadores = async (offset) => {
    const n = ++seqUtil.current;
    if (offset === 0) setLista(prev => ({ ...prev, estado: "a_carregar", erro: null }));
    const r = admResposta(await adminListarUtilizadores({ pesquisa: pesquisaAplicada, condicao, limite: ADM_LIMITE, offset }));
    if (!vivo.current || n !== seqUtil.current) return; // resposta antiga (outra pesquisa/filtro/saída): ignorada
    if (r.erro) { setLista(prev => ({ ...prev, estado: "erro", erro: r.erro })); return; }
    const itens = primeiraLista(r.dados, ["utilizadores"]);
    setLista(prev => ({ estado: "ok", erro: null, resumo: r.dados, itens: offset === 0 ? itens : [...prev.itens, ...itens], mais: paginaDe(r.dados, itens, offset) }));
  };
  useEffect(() => { const t = setTimeout(() => setPesquisaAplicada(pesquisa.trim()), 450); return () => clearTimeout(t); }, [pesquisa]);

  const abrirUtilizador = async (u) => {
    setSelecionado(u); setClassificacao(null); setMsg(null);
    setDetalhe({ estado: "a_carregar", dados: null, erro: null });
    const r = admResposta(await adminCondicaoUtilizador(u.id));
    if (!vivo.current) return;
    setDetalhe(prev => prev && r.erro ? { estado: "erro", dados: null, erro: r.erro } : { estado: "ok", dados: r.dados, erro: null });
  };
  const reclassificar = async () => {
    if (!selecionado) return;
    const id = selecionado.id;
    setClassificacao({ estado: "a_carregar" });
    const r = admResposta(await adminClassificarAcesso(id));
    if (!vivo.current) return;
    setClassificacao(r.erro ? { estado: "erro", erro: r.erro } : { estado: "ok", dados: r.dados });
  };

  const carregarPagamentos = async (offset) => {
    const n = ++seqPag.current;
    if (offset === 0) setPags(prev => ({ ...prev, estado: "a_carregar", erro: null }));
    const r = admResposta(await adminListarPagamentos({ utilizadorId: pagFiltro.utilizador ? pagFiltro.utilizador.id : null, estado: pagFiltro.estado, origem: pagFiltro.origem, limite: ADM_LIMITE, offset }));
    if (!vivo.current || n !== seqPag.current) return;
    if (r.erro) { setPags(prev => ({ ...prev, estado: "erro", erro: r.erro })); return; }
    const itens = primeiraLista(r.dados, ["pagamentos", "itens", "resultados"]);
    setPags(prev => ({ estado: "ok", erro: null, dados: r.dados, itens: offset === 0 ? itens : [...prev.itens, ...itens], mais: paginaDe(r.dados, itens, offset) }));
  };
  useEffect(() => { if (aba === "pagamentos") carregarPagRef.current(0); }, [aba, pagFiltro]);

  const carregarConvites = async (offset) => {
    const n = ++seqConv.current;
    if (offset === 0) setConv(prev => ({ ...prev, estado: "a_carregar", erro: null }));
    const r = admResposta(await adminMonitorizarConvites({ estado: convEstado === "todos" ? null : convEstado, limite: ADM_LIMITE, offset }));
    if (!vivo.current || n !== seqConv.current) return;
    if (r.erro) { setConv(prev => ({ ...prev, estado: "erro", erro: r.erro })); return; }
    const itens = primeiraLista(r.dados, ["recompensas"]);
    setConv(prev => ({ estado: "ok", erro: null, dados: r.dados, itens: offset === 0 ? itens : [...prev.itens, ...itens], mais: paginaDe(r.dados, itens, offset) }));
  };
  const carregarMonitorizacao = async () => {
    const n = ++seqMon.current;
    setNMon(prev => ({ ...prev, estado: "a_carregar", erro: null }));
    const r = admResposta(await adminMonitorizarNotificacoes());
    if (!vivo.current || n !== seqMon.current) return;
    setNMon(r.erro ? { estado: "erro", dados: null, erro: r.erro } : { estado: "ok", dados: r.dados, erro: null });
  };
  const carregarFalhas = async (offset) => {
    const n = ++seqFal.current;
    if (offset === 0) setFal(prev => ({ ...prev, estado: "a_carregar", erro: null }));
    const r = admResposta(await adminListarFalhasNotificacoes({ estado: falEstado === "todos" ? null : falEstado, limite: 50, offset }));
    if (!vivo.current || n !== seqFal.current) return;
    if (r.erro) { setFal(prev => ({ ...prev, estado: "erro", erro: r.erro })); return; }
    const itens = primeiraLista(r.dados, ["falhas"]);
    const total = Number(r.dados.total);
    setFal(prev => { const todos = offset === 0 ? itens : [...prev.itens, ...itens]; return { estado: "ok", erro: null, itens: todos, total: Number.isFinite(total) ? total : null, mais: Number.isFinite(total) ? todos.length < total : itens.length >= 50 }; });
  };
  const carregarAuditoria = async (offset) => {
    const n = ++seqAud.current;
    if (offset === 0) setAud(prev => ({ ...prev, estado: "a_carregar", erro: null }));
    const r = admResposta(await adminListarAuditoriaNotificacoes({ utilizadorId: audUtil ? audUtil.id : null, limite: 50, offset }));
    if (!vivo.current || n !== seqAud.current) return;
    if (r.erro) { setAud(prev => ({ ...prev, estado: "erro", erro: r.erro })); return; }
    const itens = primeiraLista(r.dados, ["registos"]);
    const total = Number(r.dados.total);
    setAud(prev => { const todos = offset === 0 ? itens : [...prev.itens, ...itens]; return { estado: "ok", erro: null, itens: todos, total: Number.isFinite(total) ? total : null, mais: Number.isFinite(total) ? todos.length < total : itens.length >= 50 }; });
  };
  const confirmarReactivar = async () => {
    if (!reactivar || reactivar.aEnviar) return;
    setReactivar(prev => ({ ...prev, aEnviar: true, erro: null }));
    const r = admResposta(await adminReactivarNotificacao(reactivar.id));
    if (!vivo.current) return;
    if (r.erro) { setReactivar(prev => ({ ...prev, aEnviar: false, erro: r.erro })); return; }
    setReactivar(null); setMsg({ tipo: "ok", texto: "Notificações reactivadas." });
    carregarFalhas(0); // actualiza a lista depois do sucesso
  };
  const carregarMonRef = useRef(null); carregarMonRef.current = carregarMonitorizacao;
  const carregarFalRef = useRef(null); carregarFalRef.current = carregarFalhas;
  const carregarAudRef = useRef(null); carregarAudRef.current = carregarAuditoria;
  useEffect(() => { if (aba === "notificacoes" && nSub === "monitorizacao") carregarMonRef.current(); }, [aba, nSub]);
  useEffect(() => { if (aba === "notificacoes" && nSub === "falhas") carregarFalRef.current(0); }, [aba, nSub, falEstado]);
  useEffect(() => { if (aba === "notificacoes" && nSub === "auditoria") carregarAudRef.current(0); }, [aba, nSub, audUtil]);
  const carregarUtilRef = useRef(null); carregarUtilRef.current = carregarUtilizadores;
  const carregarPagRef = useRef(null); carregarPagRef.current = carregarPagamentos;
  const carregarConvRef = useRef(null); carregarConvRef.current = carregarConvites;
  useEffect(() => { carregarUtilRef.current(0); }, [pesquisaAplicada, condicao]);
  useEffect(() => { if (aba === "convites") carregarConvRef.current(0); }, [aba, convEstado]);

  const confirmarResolucao = async () => {
    if (!resolver || resolver.aEnviar) return;
    const motivo = resolver.motivo.trim();
    if (motivo.length < 10 || motivo.length > 1000) return;
    setResolver(prev => ({ ...prev, aEnviar: true }));
    const r = admResposta(await adminResolverOcorrencia(resolver.ocorrencia.id || resolver.ocorrencia.ocorrencia_id, motivo));
    if (!vivo.current) return;
    if (r.erro) { setResolver(prev => ({ ...prev, aEnviar: false, erro: r.erro })); return; }
    setResolver(null); setMsg({ tipo: "ok", texto: "Ocorrência resolvida." });
    carregarConvites(0); // actualiza os dados administrativos depois do sucesso
  };

  const Chip = ({ ativo, onClick, children }) => (
    <button onClick={onClick} style={{ padding: "7px 12px", borderRadius: 20, background: ativo ? "#F59E0B" : "transparent", border: `1px solid ${ativo ? "#F59E0B" : "#2A2A2A"}`, color: ativo ? "#080808" : "#A09880", fontSize: "0.78em", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>{children}</button>
  );
  const Selo = ({ cor, children }) => <span style={{ padding: "3px 10px", borderRadius: 20, background: cor + "22", color: cor, fontSize: "0.72em", fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>;
  const caixaErro = (texto, repetir) => (
    <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", lineHeight: 1.5, background: "#EF444422", color: "#EF4444" }}>
      {texto}{repetir && <> <button onClick={repetir} style={{ background: "transparent", border: "none", color: "#F59E0B", fontWeight: 800, cursor: "pointer", fontFamily: "inherit", padding: 0, textDecoration: "underline" }}>Tentar de novo</button></>}
    </div>
  );
  const maisBtn = (visivel, aoClicar, n) => visivel ? (
    <button onClick={() => aoClicar(n)} style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 12, padding: 12, color: "#F59E0B", fontWeight: 700, fontSize: "0.86em", cursor: "pointer", fontFamily: "inherit", marginTop: 6 }}>Mais</button>
  ) : null;
  const cartao = { background: "#0D0D0D", border: "1px solid #161616", borderRadius: 14, padding: "14px 16px", marginBottom: 8 };

  // ── Detalhe de um utilizador ──
  if (selecionado) {
    const u = selecionado;
    return (
      <div style={S.screen}>
        <div style={S.topBar}>
          <button onClick={() => { setSelecionado(null); setMsg(null); }} style={S.backBtn}>← Voltar</button>
          <div style={{ fontWeight: 800, color: "#E8E0D0" }}>Utilizador</div>
          <div style={{ width: 60 }} />
        </div>
        <div style={{ padding: "0 16px 40px" }}>
          {(() => {
            const d = detalhe.estado === "ok" ? detalhe.dados : null;
            // A condição oficial da consulta de acesso (admin_classificar_acesso), quando feita, prevalece sobre a da lista.
            const condClass = classificacao && classificacao.estado === "ok" ? buscar(classificacao.dados, "condicao") : null;
            const cond = condClass || (d && buscar(d, "condicao")) || u.condicao;
            const inicioSub = inicioSubscricao(classificacao && classificacao.estado === "ok" ? classificacao.dados : null, d, u);
            const plano = (d && buscar(d, "plano")) || u.plano;
            const ate = (d && buscar(d, "acesso_ate")) || u.acesso_ate;
            const pendente = u.tem_pagamento_pendente === true || (d && buscar(d, "tem_pagamento_pendente") === true);
            const contacto = [u.email || (d && buscar(d, "email")), u.telefone || (d && buscar(d, "telefone"))].filter(Boolean).join(" · ");
            const pagsD = d ? buscarLista(d, ["pagamentos"]) : [];
            const recD = d ? buscarLista(d, ["recompensas"]) : [];
            const nAprov = d ? buscar(d, "total_pagamentos_aprovados") : undefined;
            const nPend = d ? buscar(d, "total_pagamentos_pendentes") : undefined;
            const dataDe = (o) => { const e = Object.entries(o || {}).find(([k, v]) => (o.estado === "rejeitado" ? /^criado_em$/ : /^(confirmado_em|criado_em)$/).test(k) && typeof v === "string") || Object.entries(o || {}).find(([k, v]) => /_em$/.test(k) && !(o.estado === "rejeitado" && /^confirmado_em$/.test(k)) && typeof v === "string"); return e ? fmtDataLuandaCurta(e[1]) : null; };
            const titulo = (t) => <div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", margin: "14px 0 8px" }}>{t}</div>;
            return (
              <>
                <div style={{ ...cartao, padding: 18, marginBottom: 14 }}>
                  <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#E8E0D0", marginBottom: 4 }}>{u.nome || (d && buscar(d, "nome")) || "(sem nome)"}</div>
                  <div style={{ fontSize: "0.85em", color: "#8A8070", marginBottom: 8, wordBreak: "break-all" }}>{contacto || "—"}</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {cond && <Selo cor={COR_CONDICAO[cond] || "#A09880"}>{ROTULO_CONDICAO[cond] || cond}</Selo>}
                    {pendente && <Selo cor="#F59E0B">Pagamento pendente</Selo>}
                  </div>
                  {(plano || ate || inicioSub) && (
                    <div style={{ fontSize: "0.82em", color: "#A09880", marginTop: 10 }}>
                      {plano && <>Plano {trad(plano)}</>}{plano && inicioSub && " · "}{inicioSub && <>subscrição desde {fmtDataLuandaCurta(inicioSub)}</>}{(plano || inicioSub) && ate && " · "}{ate && <>acesso até {fmtDataLuandaCurta(ate)}</>}
                    </div>
                  )}
                </div>
                {detalhe.estado === "a_carregar" && <div style={{ color: "#8A8070", padding: 16 }}>A carregar a condição oficial…</div>}
                {detalhe.estado === "erro" && caixaErro(detalhe.erro, () => abrirUtilizador(u))}
                {d && (nAprov !== undefined || nPend !== undefined || pagsD.length > 0) && (
                  <>
                    {titulo("PAGAMENTOS")}
                    {(nAprov !== undefined || nPend !== undefined) && (
                      <div style={{ fontSize: "0.8em", color: "#A09880", marginBottom: 8 }}>
                        {nAprov !== undefined && <>Aprovados: <b style={{ color: "#E8E0D0" }}>{String(nAprov)}</b></>}{nAprov !== undefined && nPend !== undefined && " · "}
                        {nPend !== undefined && <>Pendentes: <b style={{ color: "#F59E0B" }}>{String(nPend)}</b></>}
                      </div>
                    )}
                    {pagsD.slice(0, 5).map((pg, n) => (
                      <div key={n} style={{ ...cartao, padding: "10px 14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                          <div style={{ color: "#E8E0D0", fontWeight: 700, fontSize: "0.88em" }}>{pg.valor != null ? fmtValorKz(pg.valor, pg.moeda) : "—"}{pg.plano ? ` · ${trad(pg.plano)}` : ""}</div>
                          <Selo cor={COR_ESTADO_PAG[pg.estado] || "#A09880"}>{trad(pg.estado) || "—"}</Selo>
                        </div>
                        <div style={{ fontSize: "0.74em", color: "#8A8070", marginTop: 4 }}>{[pg.origem ? trad(pg.origem) : null, dataDe(pg)].filter(Boolean).join(" · ") || "—"}</div>
                      </div>
                    ))}
                  </>
                )}
                {d && recD.length > 0 && (
                  <>
                    {titulo("CONVITES E RECOMPENSAS")}
                    {recD.slice(0, 5).map((r, n) => (
                      <div key={n} style={{ ...cartao, padding: "10px 14px", display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                        <Selo cor="#A09880">{trad(r.estado) || "—"}</Selo>
                        <span style={{ fontSize: "0.74em", color: "#8A8070" }}>{dataDe(r) || ""}</span>
                      </div>
                    ))}
                  </>
                )}
              </>
            );
          })()}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "10px 0" }}>
            <button onClick={() => { setPagFiltro({ estado: "todos", origem: "todos", utilizador: { id: u.id, nome: u.nome || u.email || u.id } }); setSelecionado(null); setAba("pagamentos"); }}
              style={{ flex: 1, background: "transparent", border: "1px solid #F59E0B80", borderRadius: 12, padding: 12, color: "#F59E0B", fontWeight: 700, fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit" }}>Ver pagamentos</button>
            <button onClick={reclassificar} disabled={classificacao && classificacao.estado === "a_carregar"}
              style={{ flex: 1, background: "transparent", border: "1px solid #2A2A2A", borderRadius: 12, padding: 12, color: "#A09880", fontWeight: 700, fontSize: "0.85em", cursor: "pointer", fontFamily: "inherit" }}>Consultar condição de acesso</button>
          </div>
          {classificacao && classificacao.estado === "a_carregar" && <div style={{ color: "#8A8070", padding: 8 }}>A consultar…</div>}
          {classificacao && classificacao.estado === "erro" && caixaErro(classificacao.erro)}
          {classificacao && classificacao.estado === "ok" && <div style={cartao}><ListaCampos obj={classificacao.dados} omitir={["ok", "sucesso"]} /></div>}
          <div style={{ fontSize: "0.78em", color: "#8A8070", lineHeight: 1.6, marginTop: 8 }}>
            Estes dados são só de consulta: o painel não altera o acesso, os pagamentos nem as recompensas.
          </div>
        </div>
      </div>
    );
  }

  // Totais de pagamentos: só os indicadores que o backend devolve (nada é contado no dispositivo), e só os que correspondem ao
  // filtro de estado escolhido: com um estado seleccionado mostra-se o total desse estado; sem filtro, os três e o total.
  const totaisPag = (() => {
    const d = pags.estado === "ok" ? pags.dados : null; if (!d) return null;
    const obj = ["totais", "resumo_estados", "totais_por_estado", "resumo"].map(k => d[k]).find(v => v && typeof v === "object" && !Array.isArray(v)) || d;
    const num = (v) => (typeof v === "number" || (typeof v === "string" && v !== "" && !isNaN(Number(v)))) ? v : undefined;
    const doEstado = (est) => { const k = Object.keys(obj).find(c => new RegExp(`^(total_)?${est}s?$`).test(c) && num(obj[c]) !== undefined); return k ? obj[k] : undefined; };
    const pg = d.paginacao && typeof d.paginacao === "object" ? d.paginacao : {};
    const geral = [num(pg.total), num(d.total_filtrados), num(d.total)].find(v => v !== undefined);
    const out = [];
    if (pagFiltro.estado === "todos") {
      [["pendente", "Pendentes"], ["aprovado", "Aprovados"], ["rejeitado", "Rejeitados"]].forEach(([est, rot]) => { const v = doEstado(est); if (v !== undefined) out.push([rot, v]); });
      if (geral !== undefined) out.push(["Total", geral]);
    } else if (geral !== undefined) out.push(["Resultados", geral]);
    else { const v = doEstado(pagFiltro.estado); if (v !== undefined) out.push([trad(pagFiltro.estado) + "s", v]); }
    return out.length ? out : null;
  })();
  const resumo = lista.resumo;
  const contagem = (c) => {
    const rc = resumo && resumo.resumo_condicoes;
    if (!rc) return null;
    if (Array.isArray(rc)) { const it = rc.find(x => x && x.condicao === c); const v = it && (it.total ?? it.quantidade ?? it.n); return Number.isFinite(Number(v)) ? Number(v) : null; }
    return Number.isFinite(Number(rc[c])) ? Number(rc[c]) : null;
  };
  return (
    <div style={S.screen}>
      <style>{`.klaco-hscroll{scrollbar-width:none;-ms-overflow-style:none}.klaco-hscroll::-webkit-scrollbar{display:none}`}</style>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Voltar</button>
        <div style={{ fontWeight: 800, color: "#E8E0D0" }}>Administração</div>
        <div style={{ width: 60 }} />
      </div>
      <div style={{ padding: "0 16px 40px" }}>
        {msg && (
          <div style={{ padding: "10px 12px", borderRadius: 10, marginBottom: 12, fontSize: "0.84em", background: msg.tipo === "ok" ? "#22C55E22" : "#EF444422", color: msg.tipo === "ok" ? "#22C55E" : "#EF4444" }}>{msg.texto}</div>
        )}
        {onGuia && <button onClick={onGuia} style={{ background: "transparent", border: "none", color: "#F59E0B", fontSize: "0.84em", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", padding: "0 0 10px" }}>Como funciona este painel?</button>}

        <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto" }} className="klaco-hscroll">
          {[["utilizadores", "Utilizadores"], ["pagamentos", "Pagamentos"], ["convites", "Convites"], ["notificacoes", "Notificações"]].map(([id, rot]) => (
            <button key={id} onClick={() => setAba(id)} style={{ flex: "1 0 auto", padding: "10px 12px", borderRadius: 12, background: aba === id ? "#F59E0B" : "transparent", border: `1px solid ${aba === id ? "#F59E0B" : "#2A2A2A"}`, color: aba === id ? "#080808" : "#A09880", fontSize: "0.84em", fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>{rot}</button>
          ))}
        </div>

        {/* ── Utilizadores ── */}
        {aba === "utilizadores" && (
          <>
            <input type="text" value={pesquisa} onChange={e => setPesquisa(e.target.value)} placeholder="Pesquisar por nome, e-mail ou telefone" style={{ ...S.input, marginBottom: 12 }} />
            <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 4 }} className="klaco-hscroll">
              {CONDICOES_FILTRO.filter(c => c !== "pagamento_pendente").map(c => { const n = c === "todos" ? null : contagem(c); return <Chip key={c} ativo={condicao === c} onClick={() => setCondicao(c)}>{ROTULO_CONDICAO[c] || c}{n !== null ? ` (${n})` : ""}</Chip>; })}
            </div>
            <div style={{ fontSize: "0.68em", fontWeight: 700, letterSpacing: "0.1em", color: "#9F9582", marginBottom: 6 }}>PAGAMENTOS (À PARTE DA CONDIÇÃO)</div>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              <Chip ativo={condicao === "pagamento_pendente"} onClick={() => setCondicao(c => c === "pagamento_pendente" ? "todos" : "pagamento_pendente")}>Com pagamento pendente{resumo && resumo.total_com_pagamento_pendente != null ? ` (${resumo.total_com_pagamento_pendente})` : ""}</Chip>
            </div>
            {resumo && lista.estado === "ok" && (
              <div style={{ fontSize: "0.78em", color: "#8A8070", marginBottom: 12, lineHeight: 1.6 }}>
                {resumo.total_utilizadores != null && <>Total: <b style={{ color: "#E8E0D0" }}>{resumo.total_utilizadores}</b> · </>}
                {resumo.total_filtrados != null && <>Com este filtro: <b style={{ color: "#E8E0D0" }}>{resumo.total_filtrados}</b> · </>}
                {resumo.total_com_pagamento_pendente != null && <>Com pagamento pendente: <b style={{ color: "#F59E0B" }}>{resumo.total_com_pagamento_pendente}</b></>}
              </div>
            )}
            {lista.estado === "erro" && caixaErro(lista.erro, () => carregarUtilizadores(0))}
            {lista.estado === "a_carregar" && lista.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>A carregar utilizadores…</div>}
            {lista.estado === "ok" && lista.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>Nenhum utilizador encontrado.</div>}
            {lista.itens.map(u => (
              <button key={u.id} onClick={() => abrirUtilizador(u)} style={{ ...cartao, width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "inherit", display: "block" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: "#E8E0D0", fontWeight: 700, fontSize: "0.92em" }}>{u.nome || "(sem nome)"}</div>
                    <div style={{ color: "#8A8070", fontSize: "0.78em", marginTop: 2, wordBreak: "break-all" }}>{u.email || u.telefone || "—"}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    {u.condicao && <Selo cor={COR_CONDICAO[u.condicao] || "#A09880"}>{ROTULO_CONDICAO[u.condicao] || u.condicao}</Selo>}
                    {u.tem_pagamento_pendente === true && <Selo cor="#F59E0B">Pagamento pendente</Selo>}
                  </div>
                </div>
                {(u.plano || u.acesso_ate || inicioSubscricao(u)) && (
                  <div style={{ fontSize: "0.74em", color: "#8A8070", marginTop: 8, lineHeight: 1.6 }}>
                    {u.plano && <>Plano {trad(u.plano)}</>}{u.plano && inicioSubscricao(u) && " · "}{inicioSubscricao(u) && <>desde {fmtDataLuandaCurta(inicioSubscricao(u))}</>}{(u.plano || inicioSubscricao(u)) && u.acesso_ate && " · "}{u.acesso_ate && <>até {fmtDataLuandaCurta(u.acesso_ate)}</>}
                  </div>
                )}
              </button>
            ))}
            {maisBtn(lista.estado === "ok" && lista.mais, carregarUtilizadores, lista.itens.length)}
          </>
        )}

        {/* ── Pagamentos ── */}
        {aba === "pagamentos" && (
          <>
            {pagFiltro.utilizador && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10, fontSize: "0.82em", color: "#A09880" }}>
                <span>Utilizador: <b style={{ color: "#E8E0D0" }}>{pagFiltro.utilizador.nome}</b></span>
                <button onClick={() => setPagFiltro(f => ({ ...f, utilizador: null }))} style={{ background: "transparent", border: "none", color: "#F59E0B", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Ver todos</button>
              </div>
            )}
            <div style={{ fontSize: "0.68em", fontWeight: 700, letterSpacing: "0.1em", color: "#9F9582", marginBottom: 6 }}>ESTADO</div>
            <div style={{ display: "flex", gap: 6, marginBottom: 10, overflowX: "auto", paddingBottom: 4 }} className="klaco-hscroll">
              {["todos", "pendente", "aprovado", "rejeitado"].map(e => <Chip key={e} ativo={pagFiltro.estado === e} onClick={() => setPagFiltro(f => ({ ...f, estado: e }))}>{e === "todos" ? "Todos" : trad(e)}</Chip>)}
            </div>
            <div style={{ fontSize: "0.68em", fontWeight: 700, letterSpacing: "0.1em", color: "#9F9582", marginBottom: 6 }}>ORIGEM</div>
            <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto", paddingBottom: 4 }} className="klaco-hscroll">
              {[["todos", "Todas"], ["manual", "Histórico manual"], ["bai_paga", "BAI Paga"], ["historico_nao_classificado", "Histórico anterior à integração"]].map(([id, rot]) => <Chip key={id} ativo={pagFiltro.origem === id} onClick={() => setPagFiltro(f => ({ ...f, origem: id }))}>{rot}</Chip>)}
            </div>
            {pags.estado === "erro" && caixaErro(pags.erro, () => carregarPagamentos(0))}
            {pags.estado === "a_carregar" && pags.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>A carregar pagamentos…</div>}
            {pags.estado === "ok" && pags.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>Nenhum pagamento encontrado.</div>}
            {totaisPag && (
              <div style={{ fontSize: "0.78em", color: "#8A8070", marginBottom: 12, lineHeight: 1.6 }}>
                {totaisPag.map(([rot, v], n) => <span key={rot}>{n > 0 && " · "}{rot}: <b style={{ color: "#E8E0D0" }}>{String(v)}</b></span>)}
              </div>
            )}
            {pags.itens.map((p, n) => {
              const cliente = p.cliente && typeof p.cliente === "object" ? (p.cliente.nome || p.cliente.email) : (p.cliente || p.nome || p.email);
              const origem = p.origem ? trad(p.origem) : trad("historico_nao_classificado");
              const est = p.estado || p.status;
              const bai = p.origem === "bai_paga";
              return (
                <div key={p.id || p.pagamento_id || n} style={cartao}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 6 }}>
                    <div style={{ color: "#E8E0D0", fontWeight: 800, fontSize: "0.92em" }}>{p.valor != null ? fmtValorKz(p.valor, p.moeda) : "—"}{p.plano ? ` · ${trad(p.plano)}` : ""}</div>
                    <Selo cor={COR_ESTADO_PAG[est] || "#A09880"}>{trad(est) || "—"}</Selo>
                  </div>
                  <div style={{ fontSize: "0.78em", color: "#A09880", lineHeight: 1.7 }}>
                    <b style={{ color: cliente ? "#E8E0D0" : "#8A8070" }}>{cliente || "Conta indisponível"}</b> · {origem}<br/>
                    {bai && (p.entidade != null || p.referencia_numero != null) && <>{p.entidade != null && <>Entidade {String(p.entidade)}</>}{p.entidade != null && p.referencia_numero != null && " · "}{p.referencia_numero != null && <>Ref. {String(p.referencia_numero)}</>}<br/></>}
                    {p.confirmado_em && est !== "rejeitado" ? <>Confirmado: {fmtDataHoraLuanda(p.confirmado_em)}</> : <>Criado: {p.criado_em ? fmtDataHoraLuanda(p.criado_em) : "—"}{est === "pendente" && p.expira_em && <> · Expira: {fmtDataHoraLuanda(p.expira_em)}</>}</>}
                  </div>
                </div>
              );
            })}
            {maisBtn(pags.estado === "ok" && pags.mais, carregarPagamentos, pags.itens.length)}
          </>
        )}

        {/* ── Convites ── */}
        {aba === "convites" && (
          <>
            <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto", paddingBottom: 4 }} className="klaco-hscroll">
              {[["todos", "Todas"], ["em_validacao", "Em validação"], ["disponivel", "Disponíveis"], ["utilizada", "Utilizadas"], ["anulada", "Anuladas"]].map(([id, rot]) => <Chip key={id} ativo={convEstado === id} onClick={() => setConvEstado(id)}>{rot}</Chip>)}
            </div>
            {conv.estado === "erro" && caixaErro(conv.erro, () => carregarConvites(0))}
            {conv.estado === "a_carregar" && !conv.dados && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>A carregar convites…</div>}
            {conv.dados && (
              <>
                {conv.dados.configuracao && typeof conv.dados.configuracao === "object" && (
                  <div style={cartao}><div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", marginBottom: 4 }}>PROGRAMA</div><ListaCampos obj={conv.dados.configuracao} /></div>
                )}
                {conv.dados.indicadores && typeof conv.dados.indicadores === "object" && (
                  <div style={cartao}>
                    <div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", marginBottom: 4 }}>INDICADORES</div>
                    {agruparIndicadores(conv.dados.indicadores).map(([t, o]) => (
                      <div key={t} style={{ marginTop: 8 }}>
                        <div style={{ fontSize: "0.66em", fontWeight: 700, letterSpacing: "0.08em", color: "#9F9582", marginBottom: 2 }}>{t}</div>
                        <ListaCampos obj={o} />
                      </div>
                    ))}
                    <div style={{ fontSize: "0.72em", color: "#8A8070", lineHeight: 1.5, marginTop: 8 }}>O valor bruto dos pagamentos associados não é lucro líquido.</div>
                  </div>
                )}
                <div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", margin: "14px 0 8px" }}>OCORRÊNCIAS QUE PRECISAM DE INTERVENÇÃO{primeiraLista(conv.dados, ["falhas_por_resolver"]).length ? ` (${primeiraLista(conv.dados, ["falhas_por_resolver"]).length}${conv.dados.limite_falhas_apresentadas != null ? `, até ${conv.dados.limite_falhas_apresentadas}` : ""})` : ""}</div>
                {primeiraLista(conv.dados, ["falhas_por_resolver"]).length === 0 && <div style={{ fontSize: "0.84em", color: "#8A8070", marginBottom: 8 }}>Sem ocorrências por resolver.</div>}
                {primeiraLista(conv.dados, ["falhas_por_resolver"]).map((f, n) => {
                  const tecnica = f.tecnica === true || /tecnic|técnic/i.test(String(f.tipo || f.categoria || ""));
                  const podeResolver = f.pode_resolver === true || (f.pode_resolver === undefined && !tecnica);
                  return (
                    <div key={f.id || f.ocorrencia_id || n} style={{ ...cartao, border: "1px solid #F59E0B44" }}>
                      {tecnica && <div style={{ marginBottom: 6 }}><Selo cor="#EF4444">Falha técnica</Selo></div>}
                      <ListaCampos obj={f} />
                      {podeResolver ? (
                        <button onClick={() => setResolver({ ocorrencia: f, motivo: "", aEnviar: false, erro: null })} style={{ width: "100%", marginTop: 10, background: "transparent", border: "1px solid #F59E0B80", borderRadius: 10, padding: 10, color: "#F59E0B", fontWeight: 700, fontSize: "0.84em", cursor: "pointer", fontFamily: "inherit" }}>Resolver ocorrência</button>
                      ) : <div style={{ fontSize: "0.74em", color: "#8A8070", marginTop: 8 }}>Esta ocorrência não pode ser resolvida aqui.</div>}
                    </div>
                  );
                })}
                <div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", margin: "14px 0 8px" }}>RECOMPENSAS</div>
                {conv.itens.length === 0 && conv.estado === "ok" && <div style={{ fontSize: "0.84em", color: "#8A8070" }}>Nenhuma recompensa com este filtro.</div>}
                {conv.itens.map((r, n) => (
                  <div key={r.id || n} style={cartao}>
                    {typeof r.estado === "string" && <div style={{ marginBottom: 6 }}><Selo cor={r.estado === "anulada" ? "#EF4444" : r.estado === "disponivel" ? "#22C55E" : "#F59E0B"}>{humano(r.estado)}</Selo></div>}
                    <ListaCampos obj={r} omitir={["estado"]} />
                  </div>
                ))}
                {maisBtn(conv.estado === "ok" && conv.mais, carregarConvites, conv.itens.length)}
              </>
            )}
          </>
        )}

        {/* ── Notificações ── */}
        {aba === "notificacoes" && (
          <>
            <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto", paddingBottom: 4 }} className="klaco-hscroll">
              {[["monitorizacao", "Monitorização"], ["falhas", "Falhas"], ["auditoria", "Auditoria"]].map(([id, rot]) => <Chip key={id} ativo={nSub === id} onClick={() => setNSub(id)}>{rot}</Chip>)}
            </div>

            {nSub === "monitorizacao" && (
              <>
                {nMon.estado === "erro" && caixaErro(nMon.erro, carregarMonitorizacao)}
                {nMon.estado === "a_carregar" && !nMon.dados && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>A carregar…</div>}
                {nMon.dados && (() => {
                  const d = nMon.dados;
                  const simples = Object.fromEntries(Object.entries(d).filter(([k, v]) => v === null || typeof v !== "object"));
                  const compostos = Object.entries(d).filter(([k, v]) => v && typeof v === "object" && !CHAVE_TECNICA.test(k));
                  return (
                    <>
                      <div style={cartao}><div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", marginBottom: 4 }}>ESTADO DO MOTOR</div><ListaCampos obj={simples} /></div>
                      {compostos.map(([k, v]) => (
                        <div key={k} style={cartao}>
                          <div style={{ fontSize: "0.7em", fontWeight: 800, letterSpacing: "0.08em", color: "#F59E0B", marginBottom: 4 }}>{rotuloChave(k).toUpperCase()}</div>
                          {Array.isArray(v) ? (v.length === 0 ? <div style={{ fontSize: "0.82em", color: "#8A8070" }}>Sem registos.</div> : v.slice(0, 20).map((it, n) => <div key={n} style={{ background: "#0A0A0A", border: "1px solid #161616", borderRadius: 10, padding: "6px 10px", marginBottom: 6 }}>{it && typeof it === "object" ? <ListaCampos obj={it} profundidade={1} /> : <span style={{ fontSize: "0.82em", color: "#E8E0D0" }}>{String(it)}</span>}</div>)) : <ListaCampos obj={v} profundidade={1} />}
                        </div>
                      ))}
                    </>
                  );
                })()}
              </>
            )}

            {nSub === "falhas" && (
              <>
                <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 4 }} className="klaco-hscroll">
                  {[["todos", "Todas"], ["pendente", "Pendentes"], ["requer_revisao", "Requerem revisão"], ["resolvida", "Resolvidas"]].map(([id, rot]) => <Chip key={id} ativo={falEstado === id} onClick={() => setFalEstado(id)}>{rot}</Chip>)}
                </div>
                {fal.estado === "ok" && fal.total != null && <div style={{ fontSize: "0.78em", color: "#8A8070", marginBottom: 10 }}>Total: <b style={{ color: "#E8E0D0" }}>{fal.total}</b></div>}
                {fal.estado === "erro" && caixaErro(fal.erro, () => carregarFalhas(0))}
                {fal.estado === "a_carregar" && fal.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>A carregar falhas…</div>}
                {fal.estado === "ok" && fal.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>Sem falhas.</div>}
                {fal.itens.map((f, n) => {
                  const achar = (re) => { const k = Object.keys(f).find(c => re.test(c) && !CHAVE_TECNICA.test(c) && f[c] !== null && typeof f[c] !== "object"); return k ? f[k] : undefined; };
                  const idUtil = f.utilizador_id || f.user_id || f.perfil_id || null;
                  const nome = achar(/^(user_|utilizador_)?nome$/) || achar(/email|contacto|telefone/);
                  const dt = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) ? fmtDataHoraLuanda(v) : v;
                  const linhas = [
                    ["Utilizador", nome],
                    ["Condição de acesso", (() => { const c = achar(/condicao/); return c ? (ROTULO_CONDICAO[c] || humano(c)) : undefined; })()],
                    ["Tentativas", achar(/^(?!.*proxim).*tentativa/)],
                    ["Erro", achar(/erro/)],
                    ["Última avaliação", dt(achar(/ultima.*avalia|avalia.*ultima/))],
                    ["Próxima tentativa", dt(achar(/proxim/))],
                  ].filter(([, v]) => v !== undefined && v !== "");
                  const est = achar(/^estado$/);
                  return (
                    <div key={idUtil || n} style={cartao}>
                      {est && <div style={{ marginBottom: 6 }}><Selo cor={est === "resolvida" ? "#22C55E" : est === "requer_revisao" ? "#EF4444" : "#F59E0B"}>{est === "requer_revisao" ? "Requer revisão" : humano(est)}</Selo></div>}
                      {linhas.map(([k, v]) => (
                        <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "5px 0", borderBottom: "1px solid #161616", fontSize: "0.82em" }}>
                          <span style={{ color: "#8A8070", flexShrink: 0 }}>{k}</span><span style={{ color: "#E8E0D0", fontWeight: 600, textAlign: "right", wordBreak: "break-word" }}>{String(v)}</span>
                        </div>
                      ))}
                      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                        {idUtil && <button onClick={() => { setAudUtil({ id: idUtil, nome: nome || "Utilizador" }); setNSub("auditoria"); }} style={{ flex: 1, background: "transparent", border: "1px solid #2A2A2A", borderRadius: 10, padding: 10, color: "#A09880", fontWeight: 700, fontSize: "0.82em", cursor: "pointer", fontFamily: "inherit" }}>Ver auditoria</button>}
                        {f.pode_reactivar === true && idUtil && <button onClick={() => setReactivar({ id: idUtil, nome: nome || "este utilizador", aEnviar: false, erro: null })} style={{ flex: 1, background: "transparent", border: "1px solid #F59E0B80", borderRadius: 10, padding: 10, color: "#F59E0B", fontWeight: 700, fontSize: "0.82em", cursor: "pointer", fontFamily: "inherit" }}>Reactivar</button>}
                      </div>
                    </div>
                  );
                })}
                {maisBtn(fal.estado === "ok" && fal.mais, carregarFalhas, fal.itens.length)}
              </>
            )}

            {nSub === "auditoria" && (
              <>
                {audUtil && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10, fontSize: "0.82em", color: "#A09880" }}>
                    <span>Utilizador: <b style={{ color: "#E8E0D0" }}>{audUtil.nome}</b></span>
                    <button onClick={() => setAudUtil(null)} style={{ background: "transparent", border: "none", color: "#F59E0B", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Ver todos</button>
                  </div>
                )}
                {aud.estado === "ok" && aud.total != null && <div style={{ fontSize: "0.78em", color: "#8A8070", marginBottom: 10 }}>Total: <b style={{ color: "#E8E0D0" }}>{aud.total}</b></div>}
                {aud.estado === "erro" && caixaErro(aud.erro, () => carregarAuditoria(0))}
                {aud.estado === "a_carregar" && aud.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>A carregar auditoria…</div>}
                {aud.estado === "ok" && aud.itens.length === 0 && <div style={{ textAlign: "center", color: "#8A8070", padding: 40 }}>Sem registos.</div>}
                {aud.itens.map((a, n) => (
                  <div key={a.id || n} style={cartao}>
                    <div style={{ color: "#E8E0D0", fontWeight: 800, fontSize: "0.9em", marginBottom: 6 }}>{humano(a.accao)}</div>
                    <div style={{ fontSize: "0.78em", color: "#A09880", lineHeight: 1.7 }}>
                      Administrador: <b style={{ color: "#E8E0D0" }}>{a.admin_nome || "—"}</b><br/>
                      Utilizador: <b style={{ color: "#E8E0D0" }}>{a.user_nome || "Conta indisponível"}</b><br/>
                      {humano(a.estado_anterior)} → <b style={{ color: "#E8E0D0" }}>{humano(a.estado_novo)}</b><br/>
                      {a.registado_em ? fmtDataHoraLuanda(a.registado_em) : "—"}
                    </div>
                  </div>
                ))}
                {maisBtn(aud.estado === "ok" && aud.mais, carregarAuditoria, aud.itens.length)}
              </>
            )}
          </>
        )}
      </div>

      {/* Confirmação antes de reactivar as notificações de um utilizador */}
      {reactivar && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 300 }}>
          <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "24px 20px 32px" }}>
            <div style={{ fontSize: "1.05em", fontWeight: 800, color: "#E8E0D0", marginBottom: 8 }}>Reactivar as notificações?</div>
            <p style={{ fontSize: "0.84em", color: "#A09880", lineHeight: 1.6, marginBottom: 12 }}>Vais reactivar as notificações de <b style={{ color: "#E8E0D0" }}>{reactivar.nome}</b>.</p>
            {reactivar.erro && caixaErro(reactivar.erro)}
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setReactivar(null)} disabled={reactivar.aEnviar} style={{ flex: 1, background: "transparent", border: "1px solid #2A2A2A", borderRadius: 12, padding: 13, color: "#A09880", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
              <button onClick={confirmarReactivar} disabled={reactivar.aEnviar} style={{ flex: 1, ...S.btn, opacity: reactivar.aEnviar ? 0.5 : 1 }}>{reactivar.aEnviar ? "A reactivar…" : "Confirmar"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmação antes de resolver uma ocorrência */}
      {resolver && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 300 }}>
          <div style={{ width: "100%", maxWidth: 480, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: "24px 24px 0 0", padding: "24px 20px 32px" }}>
            <div style={{ fontSize: "1.05em", fontWeight: 800, color: "#E8E0D0", marginBottom: 8 }}>Resolver esta ocorrência?</div>
            <p style={{ fontSize: "0.84em", color: "#A09880", lineHeight: 1.6, marginBottom: 12 }}>
              Isto só dá a ocorrência de anulação como resolvida. Não confirma pagamentos, não faz reembolsos, não atribui recompensas nem altera o acesso. Escreve o motivo (10 a 1000 caracteres).
            </p>
            <textarea value={resolver.motivo} onChange={e => setResolver(prev => ({ ...prev, motivo: e.target.value.slice(0, 1000) }))} rows={4}
              style={{ ...S.input, width: "100%", resize: "vertical", fontFamily: "inherit" }} placeholder="Motivo da resolução" />
            <div style={{ fontSize: "0.72em", color: resolver.motivo.trim().length < 10 ? "#EF4444" : "#8A8070", margin: "4px 0 10px" }}>{resolver.motivo.trim().length}/1000 · mínimo 10</div>
            {resolver.erro && caixaErro(resolver.erro)}
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setResolver(null)} disabled={resolver.aEnviar} style={{ flex: 1, background: "transparent", border: "1px solid #2A2A2A", borderRadius: 12, padding: 13, color: "#A09880", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
              <button onClick={confirmarResolucao} disabled={resolver.aEnviar || resolver.motivo.trim().length < 10}
                style={{ flex: 1, ...S.btn, opacity: (resolver.aEnviar || resolver.motivo.trim().length < 10) ? 0.5 : 1 }}>{resolver.aEnviar ? "A resolver…" : "Confirmar"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  // O estado começa vazio: o cache local só é lido depois de se saber quem é o utilizador autenticado
  // (klaco_state:<userId>) e nunca antes de o perfil ser lido do servidor, que é a fonte oficial.
  const [state, setState] = useState(INIT);
  const [screen, setScreen] = useState("auth");
  const [userId, setUserId] = useState(null);       // id do utilizador autenticado (Supabase)
  const [aCarregar, setACarregar] = useState(true); // a verificar sessão ao arrancar
  const [authReady, setAuthReady] = useState(false); // decisão de navegação inicial concluída
  const [bloqueado, setBloqueado] = useState(false); // ecrã de PIN a bloquear o acesso
  const [confirmacaoAdiada, setConfirmacaoAdiada] = useState(false); // "Ainda não recebi": não insistir nesta sessão
  const [definirPin, setDefinirPin] = useState(false); // mostrar ecrã de criar PIN
  const [isAdmin, setIsAdmin] = useState(false); // perfil.is_admin — mostra painel de admin
  // Verificação legal na ENTRADA (login ou reabertura com sessão guardada):
  // "inactivo" sem sessão | "a_verificar" | "ok" | "por_aceitar" | "erro". Só "ok" abre a app, e só
  // para o utilizador a quem a verificação pertence (uid): uma troca de conta obriga a nova verificação.
  const [termosVerif, setTermosVerif] = useState({ estado: "a_verificar", versao: null, uid: null });
  const [termosTentativa, setTermosTentativa] = useState(0);         // "Tentar de novo" / depois de aceitar
  const [docsLegaisVigentes, setDocsLegaisVigentes] = useState(DOCS_LEGAIS);
  const [notificacoes, setNotificacoes] = useState([]);           // lista vinda de public.notificacoes
  const [mostrarNotificacoes, setMostrarNotificacoes] = useState(false);
  const lembretesExecutadosPara = useRef(null); // userId para o qual gerar-lembretes já correu nesta sessão
  const saveTimer = useRef(null);
  const gravarRef = useRef(null);                   // gravarEstado (a gravação automática usa sempre a versão actual)
  const userIdRef = useRef(null);                   // utilizador actual (para validar respostas assíncronas)
  const sessaoId = useRef(0);                       // muda a cada troca/fim de sessão: respostas de sessões anteriores são ignoradas
  const gravacaoEmCurso = useRef(null);             // gravação em curso (no máximo uma de cada vez nesta sessão)
  const reinicioPendenteRef = useRef(null);         // reinício por confirmar (registo de lerReinicioPendente): gravações suspensas
  const conflitoRef = useRef(false);                // KL001: gravações desactualizadas suspensas até o perfil ser lido de novo
  const conflitoTimer = useRef(null);
  const tratarConflitoRef = useRef(null);
  const cargaRef = useRef(false);                   // o próximo estado vem do servidor (cache marcado como sincronizado)
  const sincRef = useRef(null);                     // último estado confirmado pelo servidor
  const [reinicioPendente, setReinicioPendente] = useState(null);
  const reinicioEmCurso = useRef(null);             // operação financeira a decorrer (token da sessão): pára a gravação automática
  const [tickGravar, setTickGravar] = useState(0);  // volta a agendar a gravação quando o reinício termina
  const estadoActualRef = useRef(null);             // estado mais recente (para gravar antes do reinício)
  const recarregarRef = useRef(null);               // recarregarDoServidor (a gravação automática não depende dele)
  const [reinicioOk, setReinicioOk] = useState(false); // o servidor diz que «Recomeçar vida financeira» está disponível
  // SÓ permitir gravar em perfis.dados DEPOIS de o perfil ter sido carregado do Supabase.
  // Isto impede que o estado inicial vazio sobrescreva (apague) os dados já guardados.
  const podeGravar = useRef(false);
  const [perfilFalhou, setPerfilFalhou] = useState(null); // {login, email} se o perfil não pôde ser lido: nova tentativa
  const [aTentarPerfil, setATentarPerfil] = useState(false);
  const tentarPerfilRef = useRef(null);
  const [perfilLido, setPerfilLido] = useState(false); // o perfil foi lido do servidor (condição para mostrar os guias)
  // Segurança do PIN (servidor): estado individual (klaco_pin_estado), conta que já passou o PIN nesta sessão e fluxo de recuperação.
  const [pinSrv, setPinSrv] = useState({ estado: "a_carregar", dados: null, uid: null });
  const [pinSessaoOk, setPinSessaoOk] = useState(null);
  const [pinFluxo, setPinFluxo] = useState(null);           // null | "recuperar_pin"
  const [eliminacaoOk, setEliminacaoOk] = useState(false);  // o servidor diz que a eliminação de conta está disponível (só para o guia)
  // Estado OFICIAL do servidor, sempre ligado ao utilizador a quem pertence (uid): configuração de pagamentos,
  // condição de acesso e programa de convites. Nada disto vem da cache nem do estado local.
  const [cfgPag, setCfgPag] = useState({ estado: "a_carregar", dados: null, uid: null });
  const [acessoSrv, setAcessoSrv] = useState({ estado: "a_carregar", dados: null, uid: null });
  const [convite, setConvite] = useState({ estado: "a_carregar", uid: null, codigo: null, saldo: null });
  const carregarServidorRef = useRef({});              // carregadores do servidor (acesso, pagamentos, convites) para os efeitos
  const refConviteElegivel = useRef(null);          // uid para o qual o código ?ref= pode ser registado (conta nova, sem setup)
  const registoConviteEmCurso = useRef(false);
  const conviteTentativas = useRef(0);                // tentativas recuperáveis de registo do convite (nesta sessão)
  const conviteTimer = useRef(null);
  // 1.ª despesa / 1.º rendimento adicional desta sessão, à espera de a gravação ser confirmada.
  const metricasPendentes = useRef({ uid: null, gasto: false, rendimento: false });

  estadoActualRef.current = state;
  userIdRef.current = userId;

  // Cada mudança de utilizador (entrar, sair, trocar de conta) abre uma sessão nova: tudo o que ficou a meio na
  // anterior (gravações, guias, verificações) deixa de poder alterar o estado.
  useEffect(() => {
    sessaoId.current += 1;
    setGuiasSessao({});
    if (guiasPendentes.current.uid && guiasPendentes.current.uid !== userId) {
      guiasPendentes.current = { uid: null, itens: {} };
      if (guiasTimer.current) { clearTimeout(guiasTimer.current); guiasTimer.current = null; }
    }
  }, [userId]);

  // Depois de o perfil ser lido: pede ao servidor a condição de acesso, a configuração de pagamentos e o estado dos convites.
  useEffect(() => {
    if (!userId || !perfilLido) return;
    const c = carregarServidorRef.current;
    if (c.acesso) { c.acesso(); c.cfg(); c.convite(); }
  }, [userId, perfilLido]);
  // Convidado novo: regista o código ?ref= (e volta a tentar depois de o setup terminar, se a comunicação falhou).
  useEffect(() => {
    if (!userId || !perfilLido) return;
    if (carregarServidorRef.current.registar) carregarServidorRef.current.registar(userId);
  }, [userId, perfilLido, state.setup]);
  // Se a condição de acesso não pôde ser lida, tenta de novo (sem nunca a tratar como «expirado»).
  useEffect(() => {
    if (!userId || !perfilLido || acessoSrv.estado !== "erro") return;
    const t = setInterval(() => { if (carregarServidorRef.current.acesso) carregarServidorRef.current.acesso(); }, 30000);
    return () => clearInterval(t);
  }, [userId, perfilLido, acessoSrv.estado]);

  // Gravação única e em fila: nunca há duas gravações em simultâneo nesta sessão. Devolve { r, sessao }, com r =
  // true | false | "conflito" | "suspenso" (reinício em curso/por confirmar) | "sessao" (a sessão mudou).
  const gravarEstado = async (estado, { proprio = false } = {}) => {
    const uid = userId; const sessao = sessaoId.current;
    while (gravacaoEmCurso.current) { try { await gravacaoEmCurso.current; } catch (e) {} }
    if (sessao !== sessaoId.current || uid !== userIdRef.current) return { r: "sessao", sessao };
    if (!proprio && (reinicioEmCurso.current || reinicioPendenteRef.current || conflitoRef.current)) return { r: "suspenso", sessao };
    const p = guardarDados(uid, estado);
    gravacaoEmCurso.current = p;
    try { return { r: await p, sessao }; }
    finally { if (gravacaoEmCurso.current === p) gravacaoEmCurso.current = null; }
  };
  gravarRef.current = gravarEstado;
  const esperarGravacoes = async () => {
    while (gravacaoEmCurso.current) { try { await gravacaoEmCurso.current; } catch (e) {} }
  };

  // Cache local imediato (offline) sempre que o estado muda.
  // Cache por utilizador: só depois de o perfil dessa conta ser lido; o objecto leva dono, dados, revisão e estado de
  // sincronização (sincronizado = o estado é o que o servidor confirmou).
  useEffect(() => {
    if (!userId || !perfilLido) return;
    if (cargaRef.current) { sincRef.current = state; cargaRef.current = false; }
    escreverCache(userId, state, sincRef.current === state);
  }, [state, userId, perfilLido]);

  // Recarrega do servidor os dados desta conta e substitui o estado local por eles (sem reenviar nada).
  // Usado quando o servidor recusa uma gravação por dados desactualizados.
  const recarregarDoServidor = async () => {
    if (!userId) return false;
    const uid = userId; const sessao = sessaoId.current;
    const perfil = await carregarPerfil(uid);
    if (!perfil || sessao !== sessaoId.current || uid !== userIdRef.current) return false; // resposta de outra sessão: ignorada
    const dados = perfil.dados && typeof perfil.dados === "object" ? perfil.dados : {};
    cargaRef.current = true; // estado vindo do servidor → cache sincronizado
    setState(prev => estadoDoServidor(prev, perfil, dados, infoAssinatura(perfil), {}));
    return true;
  };
  recarregarRef.current = recarregarDoServidor;

  // KL001 (dados desactualizados): as gravações ficam SUSPENSAS (nada do estado antigo é reenviado, nem com a revisão
  // nova) até o perfil ser lido de novo do servidor. Se a leitura falhar, repete-se sozinha; só então se retoma.
  const tratarConflito = () => {
    if (conflitoRef.current) return;
    conflitoRef.current = true;
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const uid = userId; const sessao = sessaoId.current;
    const tentar = async () => {
      conflitoTimer.current = null;
      if (sessao !== sessaoId.current || uid !== userIdRef.current) { conflitoRef.current = false; return; }
      const ok = await recarregarDoServidor();
      if (sessao !== sessaoId.current || uid !== userIdRef.current) { conflitoRef.current = false; return; }
      if (ok) { conflitoRef.current = false; setTickGravar(t => t + 1); }
      else conflitoTimer.current = setTimeout(tentar, 10000);
    };
    tentar();
  };
  tratarConflitoRef.current = tratarConflito;

  // Ao arrancar: verificar se há sessão ativa e carregar o perfil do Supabase.
  useEffect(() => {
    let vivo = true;
    // Ecrãs internos seguros de restaurar após refresh (não decidem segurança sozinhos)
    const ecrasRestauraveis = ["dashboard", "goals", "charts", "settings", "convite", "editarDados", "todasDespesas", "todasEntradas", "etiquetas"];
    let ecraGuardado = null;
    try { ecraGuardado = window.sessionStorage.getItem("klaco_screen"); } catch (e) {}
    preservarCacheLegado(); // cache antigo sem proprietário: guardado à parte, nunca recuperado
    let uidSessao = null;

    // Decide o ecrã final quando o utilizador tem setup completo:
    // restaura o ecrã onde estava (se for seguro), senão vai ao dashboard.
    const decidirEcraComSetup = (ehAdmin) => {
      if (ecraGuardado && ecrasRestauraveis.includes(ecraGuardado)) return ecraGuardado;
      if (ecraGuardado === "admin" && ehAdmin) return "admin"; // admin só se confirmado is_admin
      return "dashboard";
    };

    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && vivo) {
          uidSessao = session.user.id;
          setUserId(session.user.id);
          const perfil = await carregarPerfil(session.user.id);
          // A sessão pode ter mudado enquanto o perfil era lido (troca de conta noutro separador): ignora a resposta.
          if (vivo && userIdRef.current && userIdRef.current !== session.user.id) return;
          if (perfil && vivo) {
            const uidPerfil = session.user.id;
            const cacheDono = lerCache(uidPerfil); // cache desta conta (com proprietário verificável), ou null
            preservarNaoSincronizado(uidPerfil);   // alterações locais por sincronizar ficam à parte, nunca sobrescritas
            const ehAdmin = perfil.is_admin === true;
            setIsAdmin(ehAdmin);
            const contaInfo = infoAssinatura(perfil);
            const dados = perfil.dados && Object.keys(perfil.dados).length ? perfil.dados : null;
            // Código ?ref= de um link aberto com sessão já activa: só serve a uma conta nova (sem setup).
            if (dados && dados.setup) { limparRefPendente(); refConviteElegivel.current = null; } else refConviteElegivel.current = uidPerfil;
            if (dados) {
              // perfil.nome (coluna oficial) tem prioridade sobre o nome em dados/cache.
              cargaRef.current = true; // estado vindo do servidor → cache sincronizado
              setState(prev => estadoDoServidor(null, perfil, dados, contaInfo, { conta: true, ...(perfil.email || session.user.email ? { email: perfil.email || session.user.email } : {}) }));
              if (dados.setup) {
                // Tem setup: restaura o ecrã onde estava (validado), com PIN se aplicável
                if (dados.pin) { setBloqueado(true); setScreen(decidirEcraComSetup(ehAdmin)); }
                else setScreen(decidirEcraComSetup(ehAdmin));
              } else {
                setScreen("setup");
              }
            } else if (cacheDono && cacheDono.dados.setup && cacheDono.revisao === revisaoDoPerfil(perfil).revisaoFinanceira) {
              // Sem dados no servidor, mas existe cache DESTA conta (proprietário verificado) da mesma revisão
              // financeira: não há histórico apagado para restaurar e pode ser a única cópia dos dados desta conta.
              setState(() => ({ ...INIT, ...cacheDono.dados, ...contaInfo, ...revisaoDoPerfil(perfil), conta: true }));
              setScreen(decidirEcraComSetup(ehAdmin));
            } else {
              // Sem dados no servidor e sem cache desta conta (sem proprietário, de outra conta ou de outra revisão):
              // nunca preenche o perfil. Nada é apagado nem enviado.
              cargaRef.current = true;
              setState(prev => estadoDoServidor(null, perfil, null, contaInfo, { conta: true, ...(perfil.email || session.user.email ? { email: perfil.email || session.user.email } : {}) }));
              setScreen("setup");
            }
            restaurarReinicioPendente(uidPerfil);
            podeGravar.current = true; // perfil lido do servidor → seguro gravar
            setPerfilLido(true);
          } else if (vivo) {
            // O perfil NÃO foi lido: não se mostra nem se grava nada com o cache (nunca substitui o servidor) e
            // a app oferece nova tentativa (ecrã «Não foi possível carregar os teus dados»).
            setPerfilFalhou({ login: false, email: null });
          }
        }
        // Sem sessão: fica em "auth" (o valor inicial). Não força nada.
      } catch (e) {
        console.error("sessão:", e);
        // Erro a carregar com sessão: não se usa o cache; oferece nova tentativa.
        if (vivo && uidSessao) setPerfilFalhou({ login: false, email: null });
      }
      finally { if (vivo) { setACarregar(false); setAuthReady(true); } }
    })();

    // Reagir a login/logout noutros separadores/sessões
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      wpAoMudarSessao(uid); // subscrição Push de outra conta, ou sem sessão: cancela-se neste navegador
      // Se a sessão desaparece (logout/expirou), volta a auth
      if (!uid) { setScreen("auth"); setIsAdmin(false); }
    });
    return () => { vivo = false; sub?.subscription?.unsubscribe?.(); };
  }, []);

  // Guardar o ecrã atual (para restaurar após refresh) — só telas internas seguras.
  useEffect(() => {
    if (!authReady) return;
    try {
      if (["auth", "setup"].includes(screen)) window.sessionStorage.removeItem("klaco_screen");
      else window.sessionStorage.setItem("klaco_screen", screen);
    } catch (e) {}
  }, [screen, authReady]);

  // Guardar o estado no Supabase, com debounce (evita gravar a cada tecla).
  // Só grava depois de o perfil ter sido carregado (podeGravar), para nunca
  // sobrescrever perfis.dados com um estado inicial vazio.
  // Se o servidor recusar por dados desactualizados ("conflito": reinício financeiro feito entretanto,
  // por exemplo noutro aparelho), a app recarrega os dados do servidor e NÃO reenvia o estado antigo.
  // Durante um reinício em curso não se grava (o reinício trata de gravar e de actualizar o estado).
  useEffect(() => {
    if (!userId || !podeGravar.current || reinicioEmCurso.current || reinicioPendenteRef.current || conflitoRef.current) return;
    if (sincRef.current === state) return; // já é o que o servidor confirmou (acabado de ler ou gravar): nada a gravar, sem ciclos de conflito
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      saveTimer.current = null;
      if (reinicioEmCurso.current || reinicioPendenteRef.current || conflitoRef.current) return;
      const { r: guardou, sessao } = await gravarRef.current(state);
      // Resposta de uma sessão anterior, ou reinício iniciado entretanto: não altera nada.
      if (sessao !== sessaoId.current || guardou === "sessao" || guardou === "suspenso") return;
      if (guardou === true) {
        confirmarMetricas(metricasPendentes.current, userId, state);
        sincRef.current = state; // este estado está confirmado no servidor
        if (estadoActualRef.current === state) escreverCache(userId, state, true);
      }
      else if (guardou === "conflito") { if (tratarConflitoRef.current) tratarConflitoRef.current(); }
      else if (guardou === false) {
        // Falhou (rede, sessão, nenhuma linha actualizada): nada ficou gravado. Volta a tentar mais tarde.
        saveTimer.current = setTimeout(() => setTickGravar(t => t + 1), 20000);
      }
    }, 1200);
    return () => { if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; } };
  }, [state, userId, tickGravar]);

  // Acumulação automática dos objectivos: uma vez por período, soma a poupança mensal.
  // O identificador do período é a data de recebimento em vigor. Cada objectivo guarda
  // o último período em que já acumulou, para nunca somar duas vezes no mesmo período.
  // [DEV] Com o Supabase, este controlo deve viver no servidor para ser à prova de tudo.
  useEffect(() => {
    if (!state.setup) return;
    if (state.semEntradaInicial) return; // ainda não recebeu o primeiro pagamento: nada para guardar
    const periodoAtual = state.dataRecebimento || "";
    if (!periodoAtual) return;
    const objs = state.objectivos || [];
    const precisaAcumular = objs.some(g =>
      g.acumulacaoAuto && g.ultimoPeriodoAuto !== periodoAtual && (g.acumulado || 0) < g.valorAlvo
    );
    if (!precisaAcumular) return;
    setState(prev => ({
      ...prev,
      objectivos: (prev.objectivos || []).map(g => {
        if (g.acumulacaoAuto && g.ultimoPeriodoAuto !== periodoAtual && (g.acumulado || 0) < g.valorAlvo) {
          const novoAcumulado = Math.min(g.valorAlvo, (g.acumulado || 0) + (g.poupancaMensal || 0));
          return { ...g, acumulado: novoAcumulado, ultimoPeriodoAuto: periodoAtual };
        }
        return g;
      }),
    }));
  }, [state.setup, state.semEntradaInicial, state.dataRecebimento, state.objectivos]);

  // Cálculo do trial — FONTE OFICIAL: perfis.trial_inicio (servidor, protegido).
  // O trial_inicio vem do Supabase e não pode ser manipulado no navegador.
  // state.setupDate fica apenas como fallback para contas antigas sem trial_inicio.
  const inicioTrial = state.trialInicio || state.setupDate || null;
  // Condição de acesso: a fonte oficial é klaco_consultar_meu_acesso (dias de trial e data de referência de Angola
  // calculados no servidor). Se ainda não foi lida ou falhou, usa-se o perfil lido do servidor, sem conceder nada de novo.
  const acessoOk = (acessoSrv.uid === userId && acessoSrv.dados) ? acessoSrv.dados : null;
  const diasTrialSrv = acessoOk && acessoOk.dias_trial_decorridos != null ? Number(acessoOk.dias_trial_decorridos) : NaN;
  const trialDaysUsed = Number.isFinite(diasTrialSrv) ? diasTrialSrv : (inicioTrial ? diasDesdeLuanda(inicioTrial) : 0); // dias de calendário em Africa/Luanda
  const trialDaysLeft = Math.max(0, TRIAL_DAYS - trialDaysUsed);
  // Estado REAL da subscrição (calculado da data, não só de estadoConta):
  // - contaPaga: estado 'ativo' no servidor E acesso ainda válido (data no futuro)
  // - subscricaoExpirada: já teve um plano pago (tem acessoAte) mas a data já passou
  // CLASSIFICAÇÃO CENTRAL: a condição oficial (klaco_consultar_meu_acesso) manda em todos os ecrãs. O estado do perfil
  // (estadoConta/acessoAte) só serve de apresentação no curto intervalo até a RPC responder e NUNCA concede acesso novo.
  const condicaoSrv = acessoOk ? acessoOk.condicao : null;
  const contaPagaLocal = acessoPagoValido(state.estadoConta, state.acessoAte);
  const subscricaoExpiradaLocal = acessoExpirado(state.acessoAte);
  const contaPaga = acessoOk ? condicaoSrv === "subscricao_activa" : contaPagaLocal;                 // subscrição paga (não inclui recompensa)
  const acessoPorRecompensa = condicaoSrv === "acesso_recompensa";                                   // meses de convite: nem trial nem subscrição
  const emTrialSrv = condicaoSrv === "trial_activo";
  const subscricaoExpirada = acessoOk ? condicaoSrv === "acesso_expirado" : subscricaoExpiradaLocal;
  // Bloqueio: trial gratuito esgotado OU subscrição paga expirada (ambos exigem pagar).
  // Isto é apresentação (UI), não autorização: a autoridade é a base de dados
  // (is_admin, estado, plano, acesso_ate, trial_inicio), que o cliente não consegue alterar.
  // Motor financeiro (a mesma conta do dashboard) e pagamento por confirmar.
  const finApp = calcularFinancas(state);
  const cicloPorConfirmar = !!state.setup && finApp.cicloTerminado;
  // Só decide o ecrã de espera «semConfirmacao» (sem resposta do servidor); nunca declara expirado nem concede acesso.
  const expiradoLocal = state.setup && !isAdmin && !contaPagaLocal && (subscricaoExpiradaLocal || trialDaysUsed >= TRIAL_DAYS);
  // Com a condição oficial do servidor: manda ela (acesso_valido). «Requer verificação» tem ecrã próprio, sem pagamento forçado.
  // Sem a resposta do servidor NÃO se declara «expirado» (uma falha de rede não é um acesso expirado) nem se concede
  // acesso novo: ver «semConfirmacao» (ecrã de confirmação do acesso, com os dados preservados).
  const trialExpired = !!state.setup && !isAdmin && !!acessoOk &&
    acessoOk.condicao !== "requer_verificacao" && acessoOk.condicao !== "administrador" && acessoOk.acesso_valido !== true;
  const requerVerificacao = !!state.setup && !isAdmin && !!acessoOk && acessoOk.condicao === "requer_verificacao" && acessoOk.acesso_valido !== true;
  // O perfil diz «expirado» mas o servidor ainda não respondeu: espera-se um instante em vez de mostrar o pagamento por engano.
  // O perfil diz que o acesso terminou mas o servidor ainda não confirmou (a carregar ou sem ligação): ecrã de espera.
  const semConfirmacao = !!userId && !!state.setup && !isAdmin && expiradoLocal && !acessoOk;
  const acessoComFalha = semConfirmacao && acessoSrv.uid === userId && acessoSrv.estado === "erro";
  const cfgAtual = cfgPag.uid === userId ? cfgPag : { estado: "a_carregar", dados: null, uid: userId };
  const pagamentoPendenteSrv = !!acessoOk && acessoOk.tem_pagamento_pendente === true;
  const modoPag = cfgAtual.estado === "ok" && cfgAtual.dados ? cfgAtual.dados.modo : null;
  const cfgBai = modoPag === "bai_paga";                                   // pagamento por referência activo (guia disponível)
  const convitesOk = convite.uid === userId && convite.estado === "ok";    // programa de convites disponível no servidor
  const codigoConvite = convitesOk && convite.codigo ? convite.codigo : ""; // código oficial (nunca local)
  const infoAcesso = { confirmado: !!acessoOk, condicao: condicaoSrv, plano: acessoOk ? (acessoOk.plano || null) : state.planoAtivo,
    ate: acessoOk ? (acessoOk.acesso_ate || acessoOk.ultimo_acesso_recompensa_ate || null) : state.acessoAte };
  const nomePlanoSrv = infoAcesso.plano === "anual" ? "Anual" : infoAcesso.plano === "mensal" ? "Mensal" : "";
  const dataCurta = (iso) => iso ? fmtDataLuandaCurta(iso) : null;
  // Texto único do plano (Definições): só a condição oficial; sem ela, o estado do perfil lido do servidor.
  const textoPlano = (() => {
    if (acessoOk) {
      if (condicaoSrv === "subscricao_activa") return `Subscrição activa${nomePlanoSrv ? " · " + nomePlanoSrv : ""}${dataCurta(infoAcesso.ate) ? " · até " + dataCurta(infoAcesso.ate) : ""}`;
      if (condicaoSrv === "acesso_recompensa") return `Acesso por recompensa${dataCurta(infoAcesso.ate) ? " · até " + dataCurta(infoAcesso.ate) : ""}`;
      if (condicaoSrv === "trial_activo") return `Período gratuito — ${trialDaysLeft} ${trialDaysLeft === 1 ? "dia restante" : "dias restantes"}`;
      if (condicaoSrv === "administrador") return "Administrador";
      if (condicaoSrv === "requer_verificacao") return "A tua conta precisa de verificação";
      return condicaoSrv === "acesso_expirado" ? "A tua subscrição terminou — renova" : "O teu período gratuito terminou — subscreve";
    }
    return contaPagaLocal ? `Conta ativa${nomePlanoSrv ? " · " + nomePlanoSrv : ""}` : `Período gratuito — ${trialDaysLeft} dias restantes`;
  })();

  const handleDispensarDica = () => {
    setState(prev => ({ ...prev, dicaRegistoMostrada: true }));
  };

  // Reinício por confirmar (registado antes da RPC): depois de um refresh, suspende as gravações e abre o ecrã do
  // reinício, que confirma no servidor com o MESMO identificador e a MESMA revisão.
  const restaurarReinicioPendente = (uid) => {
    const r = lerReinicioPendente(uid);
    if (!r) return;
    reinicioPendenteRef.current = r;
    setReinicioPendente(r);
    setScreen("reiniciar");
  };
  // Só descarta a operação pendente se o proprietário e o UUID da operação corresponderem.
  const descartarReinicioPendente = (uid, operacaoId) => {
    limparReinicioPendente(uid, operacaoId);
    const r = reinicioPendenteRef.current;
    if (r && r.userId === uid && r.operacaoId === operacaoId) { reinicioPendenteRef.current = null; setReinicioPendente(null); }
  };

  // Aplica ao estado o perfil lido do servidor (só chamada depois de uma leitura bem-sucedida) e só então
  // activa a gravação automática.
  const aplicarPerfil = (perfil, { login, email }) => {
    const ehAdmin = perfil.is_admin === true;
    setIsAdmin(ehAdmin);
    const contaInfo = infoAssinatura(perfil);
    const dados = perfil.dados && Object.keys(perfil.dados).length ? perfil.dados : null;
    preservarNaoSincronizado(perfil.id || userId); // alterações locais por sincronizar ficam à parte
    cargaRef.current = true;                       // estado vindo do servidor → cache sincronizado
    // Sem "prev": nada do estado/cache anterior (possivelmente de outra conta) passa para esta conta.
    setState(() => estadoDoServidor(null, perfil, dados, contaInfo, { conta: true, ...(login ? { email } : (perfil.email ? { email: perfil.email } : {})) }));
    if (login && perfil.id) setPinSessaoOk(perfil.id);   // acabou de entrar com o código de confirmação: não pede o PIN a seguir
    if (dados && dados.setup) {
      if (!login && dados.pin) setBloqueado(true);
      setScreen("dashboard");
    } else {
      setScreen("setup");
    }
    restaurarReinicioPendente(perfil.id || userId);
    podeGravar.current = true; // perfil lido → seguro gravar
    setPerfilLido(true);
    setPerfilFalhou(null);
  };
  const tentarPerfilDeNovo = async () => {
    if (!userId || !perfilFalhou || aTentarPerfil) return;
    setATentarPerfil(true);
    const uid = userId;
    try {
      const perfil = await carregarPerfil(uid);
      if (perfil && uid === userIdRef.current && perfil.id === uid) aplicarPerfil(perfil, perfilFalhou); // outra sessão: ignorada
    } finally { if (uid === userIdRef.current) setATentarPerfil(false); }
  };
  tentarPerfilRef.current = tentarPerfilDeNovo;
  // Enquanto o perfil não for lido, tenta de novo sozinha (a gravação continua desligada).
  useEffect(() => {
    if (!perfilFalhou || !userId) return;
    const t = setInterval(() => { if (tentarPerfilRef.current) tentarPerfilRef.current(); }, 15000);
    return () => clearInterval(t);
  }, [perfilFalhou, userId]);

  const handleAuth = async (email, user) => {
    if (user?.id) {
      setUserId(user.id);
      // Carregar perfil (caso já exista de um login anterior). Se não for possível ler o servidor, NÃO se activa a
      // gravação nem se usam valores por omissão ou cache: mostra-se «Não foi possível carregar» com nova tentativa.
      const perfil = await carregarPerfil(user.id);
      // A sessão pode ter terminado ou mudado enquanto o perfil era lido: a resposta não pode afectar outra sessão.
      let aindaEstaSessao = !(userIdRef.current && userIdRef.current !== user.id);
      if (aindaEstaSessao) {
        try { const { data: { session: sAtual } } = await supabase.auth.getSession(); aindaEstaSessao = sAtual?.user?.id === user.id; } catch (e) { aindaEstaSessao = false; }
      }
      if (!aindaEstaSessao) return;
      if (!perfil) { setPerfilFalhou({ login: true, email }); return; }
      // Código ?ref=: só uma conta ainda sem setup (nova) pode ser associada; uma conta já estabelecida descarta-o.
      if (perfil.dados && perfil.dados.setup) { limparRefPendente(); refConviteElegivel.current = null; }
      else refConviteElegivel.current = user.id;
      aplicarPerfil(perfil, { login: true, email });
      return;
    }
    setState(prev => ({ ...prev, conta: true, email }));
    setScreen("setup");
  };

  // Limpeza local ao terminar a sessão (não chama o Supabase): estado, cache e ecrã de login.
  const limparSessaoLocal = () => {
    const uidSaida = userIdRef.current;
    preservarNaoSincronizado(uidSaida); // alterações por sincronizar ficam à parte antes de o cache desta conta sair
    podeGravar.current = false;
    sessaoId.current += 1; // respostas pendentes desta sessão passam a ser ignoradas
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    if (conflitoTimer.current) { clearTimeout(conflitoTimer.current); conflitoTimer.current = null; }
    conflitoRef.current = false; reinicioEmCurso.current = null; cargaRef.current = false; sincRef.current = null;
    // O reinício por confirmar fica guardado em localStorage (klaco_reinicio_pendente:<userId>) e volta com a conta.
    reinicioPendenteRef.current = null; setReinicioPendente(null);
    setPerfilLido(false); setPerfilFalhou(null);
    metricasPendentes.current = { uid: null, gasto: false, rendimento: false };
    setNotificacoes([]); setMostrarNotificacoes(false);
    wpCancelarSeguro({ aplica: d => !d || (!!uidSaida && d.uid === uidSaida), pendenciaUid: null }).catch(() => {}); setWebPushOk(false); setAbrirNotifPendente(false); // Push: subscrição local desta conta fora (o servidor foi avisado antes, quando havia sessão)
    setPagConfirmado(null); pagConfirmadoEmCurso.current = false;
    setGuiaAtivo(null); guiaAutoMostrado.current = false; guiaPagMostrado.current = false; setReinicioOk(false);
    setGuiasSessao({}); guiasPendentes.current = { uid: null, itens: {} };
    if (guiasTimer.current) { clearTimeout(guiasTimer.current); guiasTimer.current = null; }
    setCfgPag({ estado: "a_carregar", dados: null, uid: null }); setAcessoSrv({ estado: "a_carregar", dados: null, uid: null });
    // Um código ainda por associar estava ligado à conta que sai: descarta-se (nunca passa para a conta seguinte).
    if (refConviteElegivel.current && refConviteElegivel.current === uidSaida) limparRefPendente();
    if (conviteTimer.current) { clearTimeout(conviteTimer.current); conviteTimer.current = null; }
    conviteTentativas.current = 0; registoConviteEmCurso.current = false;
    setConvite({ estado: "a_carregar", uid: null, codigo: null, saldo: null }); refConviteElegivel.current = null;
    setPinSrv({ estado: "a_carregar", dados: null, uid: null }); setPinSessaoOk(null); setPinFluxo(null); setEliminacaoOk(false);
    setUserId(null);
    try { if (uidSaida && !cacheProtegido.has(uidSaida)) window.localStorage.removeItem(chaveCache(uidSaida)); } catch (e) {}
    setState(INIT);
    setScreen("auth");
  };

  const handleLogout = async () => {
    await wpAoSair(userIdRef.current); // desactiva ESTE dispositivo (sem revogar as preferências) enquanto ainda há sessão
    try { await supabase.auth.signOut(); } catch (e) {}
    limparSessaoLocal();
  };

  // Trocar de conta a partir do ecrã de bloqueio (teste/subscrição expirados).
  // Chama o signOut UMA só vez e verifica o resultado ANTES de limpar: se falhar (ex.: sem rede),
  // o Supabase mantém a sessão guardada e ela seria restaurada ao recarregar. Só se confirmar,
  // faz a limpeza local (estado, cache, userId) e volta ao ecrã de autenticação.
  const handleTrocarConta = async () => {
    await wpAoSair(userIdRef.current); // desactiva ESTE dispositivo (sem revogar as preferências) enquanto ainda há sessão
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (e) {
      console.error("Erro ao terminar sessão:", e);
      alert("Não foi possível terminar a sessão. Verifica a ligação e tenta de novo.");
      return;
    }
    limparSessaoLocal();
  };

  const handleSetupDone = async (data) => {
    // Persistir o nome em perfis.nome ANTES de concluir o setup (Supabase = fonte oficial).
    // ID: obter diretamente da sessão autenticada (fonte principal); userId (estado) só como fallback,
    // para não depender de um valor de estado que possa estar desatualizado.
    if (data?.nome) {
      let idParaGravar = userId; // fallback
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.id) idParaGravar = user.id;
      } catch (e) {
        console.error("Erro ao obter utilizador autenticado:", e);
      }
      if (idParaGravar) {
        const resultadoNome = await guardarNome(idParaGravar, data.nome);
        if (!resultadoNome.ok) {
          console.error("Erro ao guardar nome:", resultadoNome.erro);
          alert("Não foi possível guardar o teu nome. Verifica a ligação e tenta de novo.");
          return; // mantém no setup; não considera o cadastro concluído
        }
      }
    }
    setState(prev => ({ ...prev, ...data, setup: true, setupDate: todayStr() }));
    setScreen("dashboard");
    // Se ainda não definiu PIN, pedir para criar um agora
    if (!state.pin) setDefinirPin(true);
  };

  const handleDefinirPin = (pin) => {
    setState(prev => ({ ...prev, pin }));
    setDefinirPin(false);
  };

  const handleEntrarPin = () => setBloqueado(false);

  const handleEsqueciPin = async () => {
    // [DEV] Recuperação do PIN: enviar código pelo canal da conta.
    //   - Conta por EMAIL  → resetPasswordForEmail / link (requer SMTP configurado).
    //   - Conta por TELEFONE → novo OTP por WhatsApp/SMS (requer canal configurado).
    // Enquanto os canais não estão prontos, faz logout para reentrar pela conta.
    await handleLogout();
    setBloqueado(false);
  };

  const handleBiometria = () => {
    // Biometria (impressão digital / rosto) via WebAuthn — trata os dois tipos.
    // [DEV] Integrar WebAuthn (navigator.credentials) para desbloqueio biométrico real.
    //   Aqui, se ativa, desbloqueia. A verificação real é feita pelo dispositivo.
    setBloqueado(false);
    setPinSessaoOk(userIdRef.current);
  };
  // Conta eliminada (confirmada pelo servidor): termina a sessão (só local, sem rede) e limpa os dados locais desta conta.
  const handleContaEliminada = async () => {
    const uid = userIdRef.current;
    try { await supabase.auth.signOut({ scope: "local" }); } catch (e) {}
    limparSessaoLocal();
    try {
      const chaves = [];
      for (let i = 0; i < window.localStorage.length; i++) { const k = window.localStorage.key(i); if (k && uid && k.indexOf("klaco") === 0 && k.indexOf(uid) !== -1) chaves.push(k); }
      chaves.forEach(k => window.localStorage.removeItem(k));
      const dono = wpLerDono(); if (dono && dono.uid === uid) wpLimparDono();
      window.sessionStorage.removeItem("klaco_screen");
    } catch (e) {}
  };

  // Valida, depois de cada await, que a sessão e o utilizador continuam os mesmos (também nos blocos finally).
  const mesmaSessao = (uid, sessao) => sessao === sessaoId.current && uid === userIdRef.current;
  // Estado do PIN no servidor. Uma leitura falhada nunca vale como «sem PIN» nem como «não migrado».
  const carregarPin = async () => {
    const uid = userIdRef.current; const sessao = sessaoId.current; if (!uid) return null;
    const r = await pinEstadoLer();
    if (!mesmaSessao(uid, sessao) || (r.uid && r.uid !== uid)) return null;
    setPinSrv(r.estado === "ok" ? { estado: "ok", dados: r.dados, uid } : { estado: "erro", dados: null, uid });   // uma consulta falhada invalida o estado anterior
    return r;
  };
  // Validação do PIN no servidor (utilizadores migrados). Nunca recorre ao PIN antigo, nem quando a validação falha.
  const validarPinApp = async (pin) => {
    const uid = userIdRef.current; const sessao = sessaoId.current;
    const r = await pinValidarSrv(pin);
    if (!mesmaSessao(uid, sessao) || (r.uid && r.uid !== uid)) return { tipo: "descartada" };
    if (r.tipo === "ok") return { tipo: "ok" };
    if (r.tipo === "errado" || r.tipo === "bloqueado") setPinSrv(prev => (prev.uid === uid && prev.estado === "ok") ? { ...prev, dados: { ...prev.dados, bloqueado: r.tipo === "bloqueado", bloqueado_ate: r.bloqueadoAte, tentativas_restantes: r.restantes } } : prev);
    carregarPin();                                              // tentativas e bloqueio oficiais do servidor
    if (r.tipo === "bloqueado") return { tipo: "bloqueado" };
    if (r.tipo === "errado") return { tipo: "errado", msg: "Código errado. Tenta de novo." };
    if (r.tipo === "nao_configurado") return { tipo: "erro", msg: "O teu código seguro ainda não está configurado." };
    if (r.tipo === "desactivado") return { tipo: "erro", msg: "O código seguro não está disponível neste momento." };
    if (r.tipo === "rede") return { tipo: "rede", msg: "Sem ligação ao servidor. Tenta de novo." };
    if (r.tipo === "sessao") return { tipo: "sessao", msg: "A tua sessão terminou. Entra de novo." };
    return { tipo: "erro", msg: "Não foi possível validar o código. Tenta de novo." };
  };
  useEffect(() => {
    if (!userId || aCarregar || !authReady || !perfilLido || !state.setup) return;
    setPinSrv(prev => prev.uid === userId ? prev : { estado: "a_carregar", dados: null, uid: userId });
    carregarPin();
    // eslint-disable-next-line
  }, [userId, aCarregar, authReady, perfilLido, state.setup]);
  // Disponibilidade da eliminação de conta (só para mostrar o guia nas Definições).
  useEffect(() => {
    if (!userId || !perfilLido || !state.setup || !["settings", "guias"].includes(screen)) return;
    let vivo = true; const uid = userId;
    segChamar("estado").then(r => { if (vivo && (!r.uid || r.uid === uid)) setEliminacaoOk(r.tipo === "ok" && r.dados.eliminacao_disponivel === true && r.dados.eliminacao_email_disponivel === true && r.dados.eliminacao_execucao_disponivel === true); }).catch(() => {});
    return () => { vivo = false; };
  }, [userId, perfilLido, state.setup, screen]);
  const carregarCfgPag = async () => {
    const uid = userIdRef.current; const sessao = sessaoId.current; if (!uid) return;
    setCfgPag(prev => (prev.uid === uid && prev.estado === "ok") ? prev : { estado: "a_carregar", dados: null, uid });
    const r = await pagConfigurar();
    if (!mesmaSessao(uid, sessao) || (r.uid && r.uid !== uid)) return; // resposta de outra sessão: ignorada
    setCfgPag({ ...r, uid });
  };
  const carregarAcesso = async () => {
    const uid = userIdRef.current; const sessao = sessaoId.current; if (!uid) return null;
    const r = await acessoConsultar();
    if (!mesmaSessao(uid, sessao) || (r.uid && r.uid !== uid)) return null;
    // Falha de rede NÃO é «expirado»: mantém-se o último resultado confirmado do servidor (se houver).
    setAcessoSrv(prev => r.estado === "ok" ? { estado: "ok", dados: r.dados, uid } : { estado: "erro", dados: prev.uid === uid ? prev.dados : null, uid });
    return r.estado === "ok" ? r.dados : null;
  };
  // Pagamento confirmado pelo servidor (a confirmação é só do backend): relê o perfil e a condição de acesso oficiais.
  // Nada é calculado localmente; o acesso só muda quando klaco_consultar_meu_acesso o disser.
  // Espera limitada: nenhuma consulta fica pendurada para sempre.
  const comLimite = (promessa, ms) => Promise.race([promessa, new Promise(r => setTimeout(() => r(null), ms))]);
  const atualizarAposPagamento = async () => {
    const uid = userIdRef.current; const sessao = sessaoId.current; if (!uid || pagConfirmadoEmCurso.current) return;
    pagConfirmadoEmCurso.current = true;
    setPagConfirmado({ fase: "a_actualizar", uid });
    try {
      let valido = false;
      for (let i = 0; i < 4 && !valido; i++) {
        const [perfil, d] = await Promise.all([comLimite(carregarPerfil(uid).catch(() => null), 8000), comLimite(carregarAcesso().catch(() => null), 8000)]);
        if (!mesmaSessao(uid, sessao)) return;
        if (perfil) setState(prev => ({ ...prev, ...infoAssinatura(perfil) }));
        if (d && d.acesso_valido === true) valido = true;
        else if (i < 3) { await new Promise(r => setTimeout(r, 2000)); if (!mesmaSessao(uid, sessao)) return; }
      }
      carregarCfgPag(); carregarConvite();
      setPagConfirmado({ fase: valido ? "ok" : "por_actualizar", uid });
    } finally { pagConfirmadoEmCurso.current = false; }
  };
  // Pagamento confirmado pelo servidor (a confirmação é só do backend): relê o perfil e a condição de acesso oficiais.
  // Nada é calculado localmente nem se cria/repete nenhum pagamento; o acesso só muda quando klaco_consultar_meu_acesso o disser.
  const handlePagamentoConfirmado = () => { atualizarAposPagamento(); };
  const continuarAposPagamento = () => {
    setState(prev => prev.parabensPagamentoVisto ? prev : { ...prev, parabensPagamentoVisto: true }); // já foi mostrado o «pagamento confirmado»
    setPagConfirmado(null); setMostrarPagarJa(false); setScreen("dashboard");
  };
  const carregarConvite = async () => {
    const uid = userIdRef.current; const sessao = sessaoId.current; if (!uid) return;
    const rs = await conviteSaldo();
    if (!mesmaSessao(uid, sessao) || (rs.uid && rs.uid !== uid)) return;
    if (!rs.ok) { setConvite({ estado: rs.rede ? "erro" : "indisponivel", uid, codigo: null, saldo: rs.saldo || null }); return; }
    const c = typeof rs.saldo.codigo_convite === "string" ? rs.saldo.codigo_convite.trim().toUpperCase() : "";
    const cod = REGEX_CODIGO_CONVITE.test(c) ? c : null;
    setConvite({ estado: "ok", uid, codigo: cod, saldo: rs.saldo });
    return cod;
  };
  // Pede o código oficial (só o servidor o gera) quando o programa está disponível mas ainda não há código.
  const obterCodigoConvite = async () => {
    const uid = userIdRef.current; const sessao = sessaoId.current; if (!uid) return;
    const rc = await conviteObterCodigo();
    if (!mesmaSessao(uid, sessao) || (rc.uid && rc.uid !== uid)) return;
    if (rc.ok) { setConvite(prev => prev.uid === uid ? { ...prev, estado: "ok", codigo: rc.codigo } : prev); return rc.codigo || null; }
    return await carregarConvite();
  };
  // Convidar amigos: abre directamente o WhatsApp com a mensagem e o link oficial do utilizador. O código continua a ser gerado só pelo servidor.
  const convidarPorWhatsApp = async () => {
    const uid = userIdRef.current; if (!uid) return;
    let cod = convite.uid === uid && convite.estado === "ok" ? convite.codigo : null;
    if (!cod) { cod = await carregarConvite(); if (!cod) cod = await obterCodigoConvite(); }
    if (!cod || userIdRef.current !== uid) { setScreen("convite"); return; }      // programa indisponível ou sem código: o ecrã do convite explica o estado
    const url = `https://wa.me/?text=${encodeURIComponent(mensagemConvite(`https://klaco.app/?ref=${cod}`))}`;
    if (!window.open(url, "_blank")) window.location.assign(url);
  };
  // Associação do convidado: só depois de autenticado, só por convite_registar (nunca em perfis.dados nem em localStorage), só uma
  // tentativa de cada vez e só para a conta a que o código foi ligado (refConviteElegivel = conta nova desta sessão).
  // Resultados: confirmada/anterior/recusada terminam e limpam o código; indisponível, falha de comunicação e erro interno do
  // servidor são recuperáveis: o código fica guardado e volta a tentar-se (30 s, 2 min, 5 min, 10 min, 15 min; no máximo 5 vezes).
  const registarConvite = async (uid) => {
    const codigo = lerRefPendente();
    if (!codigo || registoConviteEmCurso.current || refConviteElegivel.current !== uid) return;
    registoConviteEmCurso.current = true;
    const sessao = sessaoId.current;
    let recuperavel = false;
    try {
      const s0 = await sessaoAtual();
      if (!s0 || !s0.user || s0.user.id !== uid || !mesmaSessao(uid, sessao)) return;
      const r = await conviteRegistar(codigo);
      // Resposta de outra sessão/conta: ignorada (não altera o código nem agenda nada para a conta nova).
      if (!mesmaSessao(uid, sessao) || (r.uid && r.uid !== uid) || refConviteElegivel.current !== uid) return;
      const res = classificarConviteRegisto(r);
      if (res === "confirmada" || res === "anterior" || res === "recusada") {
        limparRefPendente(); refConviteElegivel.current = null; conviteTentativas.current = 0;
        if (res !== "recusada") carregarConvite(); // o programa de convites do convidado também pode mudar (saldo/código)
      } else recuperavel = true;
    } finally {
      registoConviteEmCurso.current = false;
      if (recuperavel && mesmaSessao(uid, sessao) && refConviteElegivel.current === uid && lerRefPendente()) {
        const espera = [30000, 120000, 300000, 600000, 900000][conviteTentativas.current];
        conviteTentativas.current += 1;
        if (espera !== undefined) {
          if (conviteTimer.current) clearTimeout(conviteTimer.current);
          conviteTimer.current = setTimeout(() => {
            conviteTimer.current = null;
            if (mesmaSessao(uid, sessao) && carregarServidorRef.current.registar) carregarServidorRef.current.registar(uid);
          }, espera);
        }
      }
    }
  };
  carregarServidorRef.current = { acesso: carregarAcesso, cfg: carregarCfgPag, convite: carregarConvite, registar: registarConvite, obterCodigo: obterCodigoConvite };

  const handleSettingsSave = async (data) => {
    if (!userId) return { ok: false };
    if (reinicioPendenteRef.current) {
      alert("Há um reinício financeiro por confirmar. Confirma-o primeiro (Definições → Recomeçar vida financeira) antes de alterares os dados.");
      return { ok: false };
    }
    if (reinicioEmCurso.current || conflitoRef.current) return { ok: false };
    // A gravação automática e outras operações pausam enquanto isto decorre; gravações em curso terminam primeiro.
    const meu = { tipo: "edicao" };
    reinicioEmCurso.current = meu;
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const uid = userId; const sessao = sessaoId.current;
    try {
      await esperarGravacoes();
      if (!mesmaSessao(uid, sessao)) return { ok: false };
      // O nome é persistido no Supabase ANTES de atualizar o ecrã (Supabase = fonte oficial).
      if (data?.nome) {
        const rn = await guardarNome(uid, data.nome);
        if (!mesmaSessao(uid, sessao)) return { ok: false };
        if (!rn.ok) {
          alert("Não foi possível guardar o nome. Verifica a ligação e tenta de novo.");
          return { ok: false };
        }
      }
      // Rendimento, percentagens e datas: gravam-se JÁ no servidor e só depois a app mostra sucesso e actualiza o ecrã.
      const novo = aplicarEdicaoDados(estadoActualRef.current || state, data);
      const { r, sessao: sg } = await gravarEstado(novo, { proprio: true });
      if (r === "sessao" || sg !== sessaoId.current || !mesmaSessao(uid, sessao)) return { ok: false }; // resposta de outra sessão: ignorada
      if (r === true) {
        setState(prev => aplicarEdicaoDados(prev, data));
        setScreen("dashboard");
        return { ok: true };
      }
      if (r === "conflito") {
        alert("Os teus dados foram alterados noutro aparelho ou versão da app. Vamos carregar o que está guardado; confirma e altera de novo, se for preciso.");
        if (tratarConflitoRef.current) tratarConflitoRef.current();
        setScreen("dashboard");
        return { ok: false, conflito: true };
      }
      alert("Não foi possível guardar as alterações. Verifica a ligação e tenta de novo.");
      return { ok: false };
    } finally {
      // Só liberta se este bloco ainda é o dono da operação e a sessão não mudou.
      if (reinicioEmCurso.current === meu) reinicioEmCurso.current = null;
      if (mesmaSessao(uid, sessao)) setTickGravar(t => t + 1);
    }
  };

  // ── Recomeçar vida financeira ─────────────────────────────────────────────────────────────────
  // Só o servidor confirma. Antes de começar: cancela a gravação automática ainda não iniciada e ESPERA pelas que
  // estão em curso (nunca se envia um estado antigo depois do reinício). Não grava o estado completo antes: a RPC
  // trabalha sobre os dados do servidor, com a linha bloqueada. A operação é registada e CONFIRMADA em localStorage
  // (klaco_reinicio_pendente:<userId>) ANTES da RPC; se o armazenamento falhar, o reinício não é executado. Enquanto o
  // resultado for incerto, as gravações financeiras ficam suspensas e a operação original (mesmo identificador, mesma
  // revisão, mesma configuração) é a única que pode ser confirmada ou repetida. Nunca se repete sozinho.
  const handleReiniciar = async ({ operacao, config, apagarObjectivos }) => {
    if (!userId) return { estado: "erro_gravacao" };
    if (reinicioEmCurso.current) return { estado: "em_curso" };
    const pend = reinicioPendenteRef.current;
    if (pend && (pend.operacaoId !== operacao || pend.userId !== userId)) return { estado: "recusado", codigo: "reinicio_pendente" }; // nunca uma operação nova com outra por confirmar
    if (conflitoRef.current) return { estado: "recusado", codigo: "dados_a_actualizar" };
    const meu = { tipo: "reinicio" };
    reinicioEmCurso.current = meu;
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const uid = userId; const sessao = sessaoId.current;
    try {
      await esperarGravacoes();
      if (!mesmaSessao(uid, sessao)) return { estado: "recusado", codigo: "sessao_alterada" };
      let reg = pend;
      if (!reg) {
        reg = guardarReinicioPendente(uid, {
          operacaoId: operacao, revisaoEsperada: (estadoActualRef.current || state).revisaoFinanceira || 0,
          apagarObjectivos: !!apagarObjectivos, config,
        });
        // Sem confirmação de que ficou guardado, NÃO se executa uma operação destrutiva.
        if (!reg) return { estado: "recusado", codigo: "armazenamento_falhou" };
        reinicioPendenteRef.current = reg; setReinicioPendente(reg);
      }
      const r = await executarReinicioFinanceiro({ operacao: reg.operacaoId, revisao: Number(reg.revisaoEsperada) || 0, apagarObjectivos: reg.apagarObjectivos, config: reg.config });
      // Primeiro a sessão: uma resposta de outra sessão é ignorada e o registo pendente fica preservado.
      if (!mesmaSessao(uid, sessao)) return { estado: "recusado", codigo: "sessao_alterada" };
      // Só um resultado definitivo apaga o registo (e só se proprietário e UUID corresponderem); incerto mantém-no.
      if (r.estado !== "incerto") descartarReinicioPendente(uid, reg.operacaoId);
      if (r.estado === "ok") {
        const referenciaOk = await actualizarReferenciaServidor(uid, r.dados);
        if (!mesmaSessao(uid, sessao)) return { estado: "recusado", codigo: "sessao_alterada" };
        if (!referenciaOk && tratarConflitoRef.current) tratarConflitoRef.current(); // dados e referência não coincidem: recupera do servidor
        metricasPendentes.current = { uid, gasto: false, rendimento: false };
        cargaRef.current = true; // estado devolvido pelo servidor → cache sincronizado
        setState(prev => aplicarReinicioLocal(prev, r.dados, r.revisao));
        setConfirmacaoAdiada(false);
      } else if (r.estado === "conflito") {
        if (tratarConflitoRef.current) tratarConflitoRef.current();
      }
      return r;
    } finally {
      if (reinicioEmCurso.current === meu) reinicioEmCurso.current = null;
      if (mesmaSessao(uid, sessao)) setTickGravar(t => t + 1);
    }
  };
  // Resultado incerto: consulta o servidor (perfis.dados.ultimoReinicio.id). Uma consulta que ainda não mostra o
  // identificador NÃO prova que a operação falhou (pode ainda estar a terminar): as gravações continuam suspensas.
  const handleVerificarReinicio = async (operacao, revisaoAntes) => {
    if (!userId) return { estado: "incerto" };
    const uid = userId; const sessao = sessaoId.current;
    const c = await consultarResultadoReinicio(uid, operacao, revisaoAntes);
    if (!mesmaSessao(uid, sessao)) return { estado: "incerto" };
    if (!c) return { estado: "incerto" };
    if (c.aplicado) {
      const referenciaOk = await actualizarReferenciaServidor(uid, c.dados);
      if (!mesmaSessao(uid, sessao)) return { estado: "incerto" };
      if (!referenciaOk && tratarConflitoRef.current) tratarConflitoRef.current(); // dados e referência não coincidem: recupera do servidor
      descartarReinicioPendente(uid, operacao);
      metricasPendentes.current = { uid, gasto: false, rendimento: false };
      cargaRef.current = true;
      setState(prev => aplicarReinicioLocal(prev, c.dados, c.revisao));
      setConfirmacaoAdiada(false);
      return { estado: "ok" };
    }
    if (c.mudou) { descartarReinicioPendente(uid, operacao); await recarregarDoServidor(); return { estado: "conflito" }; }
    return { estado: "nao_aplicado" };
  };

  const handleAddExpense = (expense, guardarEtiqueta) => {
    // «Primeira despesa»: nunca depois de um reinício financeiro (as listas ficam vazias, a conta não é nova).
    // gastoJaRegistado: o servidor guardou, no reinício, se a 1.ª atividade desta conta já tinha sido registada.
    const isPrimeiraDespesa = state.despesas.length === 0 && !state.ultimoReinicio?.gastoJaRegistado;
    if (isPrimeiraDespesa && userId) metricasPendentes.current = { ...metricasPendentes.current, uid: userId, gasto: true };
    const jaViuHoje = state.conviteDiasMostrados?.includes(trialDaysUsed);
    // Dias em que o convite proactivo aparece: dia 0 (1ª despesa), dia 3
    // Dia 7 é coberto pelo ConquistaModal (nível Consciente)
    // «Primeira despesa» do dia 0: só uma vez (depois de «Recomeçar vida financeira» não volta a aparecer).
    const diaDeConvite = (isPrimeiraDespesa && !state.ultimoReinicio && trialDaysUsed === 0 && !jaViuHoje) ||
                         (trialDaysUsed === 3 && !jaViuHoje);

    setState(prev => {
      // Guardar etiqueta personalizada, se pedido e ainda não existir
      let etiquetas = prev.etiquetasCustom || {};
      if (guardarEtiqueta) {
        const cat = expense.categoria;
        const atuais = etiquetas[cat] || [];
        if (!atuais.some(n => n.toLowerCase() === expense.descricao.toLowerCase())) {
          etiquetas = { ...etiquetas, [cat]: [...atuais, expense.descricao] };
        }
      }
      return {
        ...prev,
        despesas: [...prev.despesas, expense],
        etiquetasCustom: etiquetas,
        conviteDiasMostrados: diaDeConvite
          ? [...(prev.conviteDiasMostrados || []), trialDaysUsed]
          : prev.conviteDiasMostrados || [],
      };
    });

    setScreen("dashboard");

    if (diaDeConvite) {
      setTimeout(() => setConviteMomento(true), 700);
    }
  };

  const handleEditExpense = (id, dados) => {
    setState(prev => ({ ...prev, despesas: prev.despesas.map(d => d.id === id ? { ...d, ...dados } : d) }));
  };
  const handleDeleteExpense = (id) => {
    setState(prev => ({ ...prev, despesas: prev.despesas.filter(d => d.id !== id) }));
  };
  const handleAddEntrada = (entrada) => {
    if ((state.entradasExtra || []).length === 0 && !state.ultimoReinicio?.rendimentoJaRegistado && userId) metricasPendentes.current = { ...metricasPendentes.current, uid: userId, rendimento: true };
    setState(prev => ({ ...prev, entradasExtra: [...(prev.entradasExtra || []), entrada] }));
    setScreen("dashboard");
  };
  const handleEditEntrada = (id, dados) => {
    setState(prev => ({ ...prev, entradasExtra: (prev.entradasExtra || []).map(e => e.id === id ? { ...e, ...dados } : e) }));
  };
  const handleDeleteEntrada = (id) => {
    setState(prev => ({ ...prev, entradasExtra: (prev.entradasExtra || []).filter(e => e.id !== id) }));
  };

  const handleSaveGoal = (goal) => {
    setState(prev => {
      // Guardar o nome como sugestão futura (se for novo), com o seu emoji
      const guardadas = prev.sugestoesObjGuardadas || [];
      const jaExiste = guardadas.some(g => g.nome.toLowerCase() === (goal.nome || "").toLowerCase());
      const novasGuardadas = (goal.nome && !jaExiste)
        ? [{ nome: goal.nome, emoji: goal.emoji || "🎯" }, ...guardadas].slice(0, 12)
        : guardadas;
      return {
        ...prev,
        objectivos: [...(prev.objectivos || []), goal],
        sugestoesObjGuardadas: novasGuardadas,
      };
    });
  };

  const handleDeleteGoal = (id) => {
    setState(prev => ({ ...prev, objectivos: (prev.objectivos || []).filter(g => g.id !== id) }));
  };

  // Reforço de um objectivo: SÓ pela RPC do servidor (sem gravação directa alternativa). O ecrã só muda depois de o
  // servidor confirmar, e então os dados são lidos do servidor (também quando ja_aplicado é true). O identificador da
  // operação mantém-se entre tentativas do mesmo pedido, para o servidor nunca aplicar o mesmo reforço duas vezes.
  const reforcoEmCurso = useRef(false);
  const handleAddToGoal = async (id, valor, categoriaOrigem) => {
    if (!userId) return { ok: false, mensagem: "Sessão indisponível. Entra de novo." };
    if (reforcoEmCurso.current) return { ok: false, duplicado: true };
    if (reinicioPendenteRef.current) return { ok: false, mensagem: "Há um reinício financeiro por confirmar. Confirma-o primeiro." };
    if (reinicioEmCurso.current || conflitoRef.current) return { ok: false, mensagem: "Está a decorrer outra operação. Tenta daqui a pouco." };
    const base = estadoActualRef.current || state;
    const periodo = soData(base.dataRecebimento);
    const quantia = Math.floor(Number(valor));
    const obj = (base.objectivos || []).find(g => g && g.id === id);
    const catOrig = categoriaOrigem === undefined || categoriaOrigem === null ? (obj && obj.categoria) : categoriaOrigem;
    if (!obj || !(quantia > 0) || !periodo || !IDS_CATS.includes(catOrig)) return { ok: false, mensagem: "Indica um valor válido e a categoria de onde sai." };
    if (base.semEntradaInicial) return { ok: false, mensagem: "Só podes registar reforços depois de receberes o rendimento." };
    reforcoEmCurso.current = true;
    const meu = { tipo: "reforco" };
    reinicioEmCurso.current = meu;        // pausa a gravação automática enquanto a operação decorre
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const uid = userId; const sessao = sessaoId.current;
    try {
      await esperarGravacoes();
      if (!mesmaSessao(uid, sessao)) return { ok: false };
      // Resolve primeiro o que está por gravar (gravação condicional pela revisão): a RPC trabalha sobre os dados do servidor.
      const actual = estadoActualRef.current || state;
      if (sincRef.current !== actual) {
        const { r, sessao: sg } = await gravarEstado(actual, { proprio: true });
        if (r === "sessao" || sg !== sessaoId.current || !mesmaSessao(uid, sessao)) return { ok: false };
        if (r === "conflito") { if (tratarConflitoRef.current) tratarConflitoRef.current(); return { ok: false, mensagem: "Os teus dados foram alterados noutro aparelho. Carregámos o que está guardado; confirma e tenta de novo." }; }
        if (r !== true) return { ok: false, mensagem: "Não foi possível guardar as tuas alterações antes do reforço. Verifica a ligação e tenta de novo." };
        sincRef.current = actual;
      }
      const revisao = (estadoActualRef.current || state).revisaoFinanceira || 0;
      const ops = lerOpsReforco(uid);
      // Uma operação pendente deste objectivo resolve-se PRIMEIRO, com exactamente os parâmetros originais (nunca se cria
      // outra para contornar um resultado incerto).
      const pendente = pendentesReforco(ops, uid, base.objectivos).find(x => String(x.p.objectivoId) === String(id));
      let alvo;
      if (pendente) alvo = pendente;
      else {
        const chave = `${uid}|${id}|${quantia}|${periodo}|${catOrig}`;
        if (!ops[chave]) ops[chave] = { operacao: novoUuid(), criadoEm: Date.now(), objectivoId: id, valor: quantia, periodo, categoria: catOrig };
        alvo = { chave, op: ops[chave], legado: false, p: { objectivoId: id, valor: quantia, periodo, categoria: catOrig } };
      }
      const outroPedido = !!pendente && !(pendente.p.valor === quantia && pendente.p.periodo === periodo && pendente.p.categoria === catOrig);
      const chave = alvo.chave;
      // Guardado (e confirmado) ANTES da chamada: sobrevive a actualizar a página. Sem persistência não se envia nada.
      if (!pendente && !gravarOpsReforco(uid, ops)) return { ok: false, mensagem: "Não foi possível guardar este reforço com segurança neste aparelho, por isso não foi enviado. Verifica o armazenamento do navegador e tenta de novo." };
      const esquecerOp = () => { const o = lerOpsReforco(uid); delete o[chave]; gravarOpsReforco(uid, o); };
      const descPend = `${fmtKz(alvo.p.valor)}${alvo.p.categoria ? ` de ${(CATS.find(c => c.id === alvo.p.categoria) || {}).label || alvo.p.categoria}` : ""}`;
      const res = await registarReforcoObjectivo({ operacao: alvo.op.operacao, objectivoId: alvo.p.objectivoId, valor: alvo.p.valor, revisao, periodo: alvo.p.periodo, categoriaOrigem: alvo.legado ? undefined : alvo.p.categoria });
      if (!mesmaSessao(uid, sessao)) return { ok: false };
      if (res.estado === "ok") {
        // A operação só se esquece depois de os dados do servidor terem sido lidos e aplicados; antes disso fica pendente
        // (mesmo UUID e parâmetros), e repeti-la só devolve «já aplicado».
        const lido = await recarregarDoServidor();   // dados confirmados pelo servidor (movimentos, acumulado, revisão)
        if (!mesmaSessao(uid, sessao)) return { ok: false };
        if (!lido) {
          if (tratarConflitoRef.current) tratarConflitoRef.current(); // repete a leitura e mantém as gravações suspensas até lá
          return { ok: false, mensagem: "O reforço foi registado, mas não foi possível actualizar os teus dados. Verifica a ligação e toca em Guardar de novo para confirmar: não será registado duas vezes." };
        }
        esquecerOp();
        if (outroPedido) return { ok: false, info: true, mensagem: `O reforço anterior (${descPend}) ficou registado. Confirma os valores e regista o novo reforço, se for preciso.` };
        return { ok: true, jaAplicado: !!res.jaAplicado };
      }
      if (res.estado === "conflito") {
        if (tratarConflitoRef.current) tratarConflitoRef.current();
        return { ok: false, mensagem: "Os teus dados foram alterados noutro aparelho. Carregámos o que está guardado; confirma e tenta de novo." };
      }
      if (res.estado === "recusado") { esquecerOp(); return { ok: false, mensagem: outroPedido ? `O reforço anterior (${descPend}) não foi aceite. Confirma os valores e tenta de novo.` : "Não foi possível registar o reforço." }; }
      if (outroPedido) return { ok: false, mensagem: `Tens um reforço anterior por confirmar (${descPend}). Verifica a ligação e tenta de novo: será resolvido primeiro e não será registado duas vezes.` };
      return { ok: false, mensagem: "Não conseguimos confirmar o reforço. Verifica a ligação e tenta de novo: não será registado duas vezes." };
    } finally {
      reforcoEmCurso.current = false;
      if (reinicioEmCurso.current === meu) reinicioEmCurso.current = null;
      if (mesmaSessao(uid, sessao)) setTickGravar(t => t + 1);
    }
  };

  const handleDeleteEtiqueta = (catId, nome) => {
    setState(prev => ({
      ...prev,
      etiquetasCustom: {
        ...(prev.etiquetasCustom || {}),
        [catId]: (prev.etiquetasCustom?.[catId] || []).filter(n => n !== nome),
      },
    }));
  };

  const handleUpdateGoal = (id, dados) => {
    setState(prev => ({
      ...prev,
      objectivos: (prev.objectivos || []).map(g =>
        g.id === id ? { ...g, ...dados } : g
      ),
    }));
  };

  // Fecho de ciclo: só acontece depois de a pessoa confirmar que recebeu (ver fecharCiclo).
  const handleConfirmarCiclo = (novoValor, proximoPagamento) => {
    setState(prev => fecharCiclo(prev, { salario: novoValor, proximoPagamento }));
    setConfirmacaoAdiada(false);
  };

  const handleConfirmarSalario = (novoValor) => {
    setState(prev => ({
      ...prev,
      salario: novoValor,
      periodoSalarioConfirmado: prev.dataRecebimento,
    }));
  };

  // Conquista: mostra modal quando utilizador atinge novo nível
  const diasAtivos = state.setupDate ? daysSince(state.setupDate) : 0;
  const nivelAtual = getNivel(diasAtivos);
  const [conquistaVista, setConquistaVista] = useState(false);
  const [conquistaModal, setConquistaModal] = useState(false);
  const [conviteMomento, setConviteMomento] = useState(false); // modal após 1ª despesa
  const [pagConfirmado, setPagConfirmado] = useState(null);       // { fase: a_actualizar | ok | por_actualizar, uid } após pagamento confirmado
  const pagConfirmadoEmCurso = useRef(false);
  const continuarPagRef = useRef(null);
  const [mostrarPagarJa, setMostrarPagarJa] = useState(false);   // ecrã de pagamento antecipado (durante teste)
  const [mostrarParabens, setMostrarParabens] = useState(false); // "Parabéns, tens acesso" após ativação
  const [webPushOk, setWebPushOk] = useState(false);   // o servidor diz que o Web Push está disponível (guia «notificacoes»)
  const [abrirNotifPendente, setAbrirNotifPendente] = useState(() => { try { return new URLSearchParams(window.location.search).get("abrir") === "notificacoes"; } catch (e) { return false; } });
  const [guiaAtivo, setGuiaAtivo] = useState(null);   // guia aberto agora: { id, modo: "auto" | "manual", voltarA? }
  const [guiasSessao, setGuiasSessao] = useState({});
  const guiasPendentes = useRef({ uid: null, itens: {} });                   // guias vistos ainda por confirmar no servidor: { id: versão }
  const guiasAEnviar = useRef(null);
  const guiasTimer = useRef(null);
  const enviarGuiasRef = useRef(null);
  const guiaAutoMostrado = useRef(false);              // no máximo um guia automático por entrada (nunca empilhado)
  const guiaPagMostrado = useRef(false);               // guia de pagamento já aberto automaticamente nesta sessão
  // Avisos com prioridade sobre o consentimento de notificações, os guias e a avaliação.
  const avisoPrioritario =
    (cicloPorConfirmar && !confirmacaoAdiada) ||
    (state.rendimentoVariavel && state.periodoSalarioConfirmado !== state.dataRecebimento) ||
    conviteMomento || conquistaModal;

  // Deteta quando a conta passou a ativa (pagamento confirmado) e ainda não celebrou
  useEffect(() => {
    // Só para subscrição paga (condição oficial); o acesso por recompensa não é um pagamento.
    const paga = contaPaga && acessoPagoValido(state.estadoConta, state.acessoAte);
    if (paga && !state.parabensPagamentoVisto && state.setup) {
      setMostrarParabens(true);
    }
  }, [state.estadoConta, state.acessoAte, state.parabensPagamentoVisto, state.setup, contaPaga]);

  // Depois de «pagamento confirmado» com o acesso já actualizado: segue sozinho para o Dashboard (há sempre o botão «Continuar»).
  useEffect(() => {
    if (!pagConfirmado || pagConfirmado.fase !== "ok") return;
    const t = setTimeout(() => { if (continuarPagRef.current) continuarPagRef.current(); }, 4000);
    return () => clearTimeout(t);
  }, [pagConfirmado]);

  // Pagamento por confirmar fora do ecrã da referência: de 30 em 30 s relê a condição oficial e o
  // perfil, sem logout/login. Só enquanto houver pagamento pendente; pára ao sair/trocar de conta. Não decide nada sozinho.
  const esperaPagamento = !!userId && perfilLido && !isAdmin && pagamentoPendenteSrv;
  useEffect(() => {
    if (!esperaPagamento) return;
    const uid = userIdRef.current; const sessao = sessaoId.current;
    const t = setInterval(async () => {
      if (document.hidden || !mesmaSessao(uid, sessao)) return;
      try {
        await carregarServidorRef.current.acesso();
        const perfil = await carregarPerfil(uid);
        if (!perfil || !mesmaSessao(uid, sessao)) return;
        const info = infoAssinatura(perfil);
        setState(prev => (prev.estadoConta === info.estadoConta && prev.acessoAte === info.acessoAte && prev.planoAtivo === info.planoAtivo) ? prev : { ...prev, ...info });
      } catch (e) { /* tenta de novo no próximo ciclo */ }
    }, 30000);
    return () => clearInterval(t);
  }, [esperaPagamento]);

  // Notificações: uma vez por sessão (por utilizador), depois de a sessão e o perfil estarem prontos,
  // gera os lembretes no servidor (dry_run:false) e carrega a lista. Erros não bloqueiam nada.
  useEffect(() => {
    if (!userId) { lembretesExecutadosPara.current = null; return; }
    if (aCarregar || !authReady || !state.setup) return;
    if (lembretesExecutadosPara.current === userId) return;
    lembretesExecutadosPara.current = userId;
    let vivo = true;
    (async () => {
      await executarGerarLembretes();
      const lista = await carregarNotificacoes(userId);
      if (vivo && lista) setNotificacoes(lista);
    })();
    return () => { vivo = false; };
  }, [userId, aCarregar, authReady, state.setup]);

  // Documentos legais: verificados UMA vez em cada entrada (login, registo ou reabertura com sessão
  // guardada). Uma sessão já aberta não é interrompida se entretanto for activada outra versão: o
  // pedido aparece na próxima entrada. Grava primeiro o visto dado no registo, depois pergunta ao
  // Supabase a versão vigente e se este utilizador a aceitou. Falha ou resposta incompleta = "erro"
  // (nunca "aceite"): a app não abre e mostra "Tentar de novo" e "Sair da conta".
  useEffect(() => {
    if (!userId) { setTermosVerif({ estado: "inactivo", versao: null, uid: null }); return; }
    if (aCarregar || !authReady) return;
    let vivo = true;
    setTermosVerif(v => (v.estado === "ok" && v.uid === userId ? v : { estado: "a_verificar", versao: null, uid: userId }));
    (async () => {
      await registarAceitacaoPendente();
      const e = await estadoTermos();
      if (!vivo) return;
      if (!e) { setTermosVerif({ estado: "erro", versao: null, uid: userId }); return; }
      // Textos da versão vigente: os do frontend se for a mesma versão; senão, os gravados no Supabase.
      let docs = DOCS_LEGAIS;
      if (e.versao_atual && e.versao_atual !== LEGAL_VERSAO) {
        docs = await conteudoTermos(e.versao_atual);
        if (!vivo) return;
        if (!docs) {
          if (e.obrigatorio && !e.aceite) { setTermosVerif({ estado: "erro", versao: null, uid: userId }); return; }
          docs = DOCS_LEGAIS;
        }
      }
      setDocsLegaisVigentes(docs);
      setTermosVerif(e.obrigatorio && !e.aceite
        ? { estado: "por_aceitar", versao: e.versao_atual, uid: userId }
        : { estado: "ok", versao: e.versao_atual, uid: userId });
    })();
    return () => { vivo = false; };
  }, [userId, aCarregar, authReady, termosTentativa]);

  // «Recomeçar vida financeira»: a opção só aparece se o servidor disser que está disponível (protecções
  // instaladas e funcionalidade activada). Uma consulta por entrada, depois da verificação legal.
  useEffect(() => {
    if (!userId) { setReinicioOk(false); return; }
    if (aCarregar || !authReady || !state.setup || termosVerif.estado !== "ok" || termosVerif.uid !== userId) return;
    let vivo = true;
    reinicioDisponivelNoServidor().then(ok => { if (vivo) setReinicioOk(ok); });
    return () => { vivo = false; };
  }, [userId, aCarregar, authReady, state.setup, termosVerif.estado, termosVerif.uid]);

  // Ao voltar à app, atualiza a lista (ex.: pagamento aprovado entretanto).
  useEffect(() => {
    if (!userId) return;
    const aoVoltar = async () => {
      if (document.visibilityState !== "visible") return;
      const lista = await carregarNotificacoes(userId);
      if (lista) setNotificacoes(lista);
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [userId]);

  const abrirNotificacoes = async () => {
    const uid = userIdRef.current, sessao = sessaoId.current;
    setMostrarNotificacoes(true);
    if (!uid) return;
    const lista = await carregarNotificacoes(uid);
    if (!lista || !mesmaSessao(uid, sessao)) return;
    const s = await sessaoAtual();                          // a lista só se aplica se a sessão autenticada ainda for a mesma
    if (!s || !s.user || s.user.id !== uid || !mesmaSessao(uid, sessao)) return;
    setNotificacoes(lista);
  };
  // Disponibilidade do Web Push segundo o servidor (para o guia), independente das Definições estarem abertas.
  const noEcraGuias = screen === "guias";
  useEffect(() => {
    if (!userId || !authReady || aCarregar || !perfilLido) return;
    const uid = userId, sessao = sessaoId.current;
    let cancelado = false;
    (async () => {
      const r = await wpRpc("klaco_web_push_consultar_estado", {}, uid);
      if (cancelado || !mesmaSessao(uid, sessao) || !r.ok) return;     // falha de consulta: não altera o que já se sabe
      setWebPushOk(r.dados.disponivel === true);
    })();
    return () => { cancelado = true; };
  }, [userId, authReady, aCarregar, perfilLido, noEcraGuias]);
  // Um pedido pendente de abrir as notificações pertence à sessão que o recebeu: se a conta mudar, descarta-se.
  const userIdAnteriorPush = useRef(null);
  useEffect(() => {
    if (userIdAnteriorPush.current && userIdAnteriorPush.current !== userId) setAbrirNotifPendente(false);
    userIdAnteriorPush.current = userId;
  }, [userId]);
  // Toque numa notificação Push: a app só mostra as notificações internas se houver sessão, perfil lido, conta
  // configurada e nenhum bloqueio (PIN, termos, acesso terminado); sem sessão, o pedido descarta-se.
  useEffect(() => {
    const aoMensagem = (ev) => { if (ev.data && ev.data.tipo === "klaco-abrir-notificacoes") setAbrirNotifPendente(true); };
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.addEventListener("message", aoMensagem);
    try { if (new URLSearchParams(window.location.search).has("abrir")) window.history.replaceState(null, "", window.location.pathname + window.location.hash); } catch (e) {}
    return () => navigator.serviceWorker.removeEventListener("message", aoMensagem);
  }, []);
  useEffect(() => {
    if (!abrirNotifPendente || !authReady) return;
    if (!userId) { setAbrirNotifPendente(false); return; }   // sem sessão: não abre nada
    if (aCarregar || !perfilLido || !state.setup || bloqueado || definirPin || trialExpired || termosVerif.estado !== "ok" || termosVerif.uid !== userId) return;
    setAbrirNotifPendente(false);
    abrirNotificacoes();
  }, [abrirNotifPendente, authReady, userId, aCarregar, perfilLido, state.setup, bloqueado, definirPin, trialExpired, termosVerif]);
  // O contador só muda depois de o servidor confirmar a atualização de lida/lida_em.
  const marcarLidas = async (ids) => {
    const ok = await marcarNotificacoesLidas(ids);
    if (ok) setNotificacoes(prev => prev.map(n => ids.includes(n.id) ? { ...n, lida: true } : n));
  };
  const [mostrarAvaliacao, setMostrarAvaliacao] = useState(false); // modal de avaliação (estrelas)
  const [mostrarPartilhaInstagram, setMostrarPartilhaInstagram] = useState(false); // convite Instagram (4-5 estrelas)
  const [avaliacaoManual, setAvaliacaoManual] = useState(false);   // aberta pelas Definições (pode fechar sempre)

  const handleEnviarAvaliacao = (avaliacao) => {
    // Envia a avaliação para o Supabase (tabela "avaliacoes"): estrelas + texto.
    if (userId) enviarAvaliacaoSupabase(userId, avaliacao.estrelas, avaliacao.texto);
    // 4 ou 5 estrelas, só uma vez: convida a partilhar a experiência no Instagram.
    const mostrarConviteInstagram = avaliacao.estrelas >= 4 && !state.convitePartilhaInstagramVisto;
    setState(prev => ({
      ...prev,
      ultimaAvaliacao: avaliacao,
      avaliacaoTrialFeita: true,
      ultimoPedidoAvaliacao: todayStr(),
      ...(mostrarConviteInstagram ? { convitePartilhaInstagramVisto: true } : {}),
    }));
    setMostrarAvaliacao(false);
    setAvaliacaoManual(false);
    if (mostrarConviteInstagram) setMostrarPartilhaInstagram(true);
  };

  const handleFecharAvaliacao = () => {
    // Fechar sem avaliar: no trial conta como "já perguntámos" (só uma vez);
    // se foi aberta manualmente, apenas fecha.
    if (!avaliacaoManual) {
      setState(prev => ({ ...prev, avaliacaoTrialFeita: true, ultimoPedidoAvaliacao: todayStr() }));
    }
    setMostrarAvaliacao(false);
    setAvaliacaoManual(false);
  };

  useEffect(() => {
    if (!state.setup) return;
    const marcos = NIVEIS.map(n => n.dias);
    if (marcos.includes(diasAtivos) && !conquistaVista) {
      setConquistaModal(true);
      setConquistaVista(true);
    }
  }, [diasAtivos, state.setup]);

  // Guias: fechar, saltar ou concluir contam como «visto» (versão actual). Fica em perfis.dados e o
  // servidor impede que uma gravação antiga o faça recuar.
  // Servidor = fonte oficial, e SÓ pela RPC marcar_guia_visualizado (nunca gravando o estado completo). Se a RPC
  // falhar, o guia fica «visto» só em memória nesta sessão (guiasSessao, fora do estado que se grava no perfil),
  // fica pendente e volta a ser enviado passados 20 s e a cada novo guia fechado.
  // Cada pedido pendente pertence a um utilizador (guiasPendentes.current = { uid, itens }). Só se envia enquanto
  // essa for a sessão actual; respostas de sessões anteriores são ignoradas e os temporizadores cancelam-se ao
  // terminar ou trocar de conta.
  const enviarGuiasPendentes = async () => {
    const pend = guiasPendentes.current;
    const sessao = sessaoId.current;
    const bloq = guiasAEnviar.current;
    // O bloqueio só vale se pertencer à sessão e ao utilizador actuais; o de uma sessão anterior não bloqueia esta.
    if (bloq && bloq.sessao === sessao && bloq.uid === userIdRef.current) return;
    if (!pend.uid || pend.uid !== userIdRef.current) return;
    const uid = pend.uid;
    const meu = { uid, sessao };
    guiasAEnviar.current = meu;
    if (guiasTimer.current) { clearTimeout(guiasTimer.current); guiasTimer.current = null; }
    const valida = () => sessao === sessaoId.current && uid === userIdRef.current;
    try {
      for (const id of Object.keys(pend.itens)) {
        if (!valida()) break;
        const versao = pend.itens[id];
        const ok = await marcarGuiaVisualizado(id, versao);
        if (!valida()) break; // resposta de outra sessão: ignorada
        if (ok) {
          if (pend.itens[id] === versao) delete pend.itens[id];
          setState(prev => ({ ...prev, guiasVisualizados: { ...(prev.guiasVisualizados || {}), [id]: Math.max(Number(prev.guiasVisualizados && prev.guiasVisualizados[id]) || 0, versao) } }));
        }
      }
    } finally {
      // Só liberta o bloqueio e agenda nova tentativa quem é o proprietário do bloqueio e continua na sessão actual.
      if (guiasAEnviar.current === meu) guiasAEnviar.current = null;
      const actual = guiasPendentes.current;
      if (valida() && actual.uid === uid && Object.keys(actual.itens).length > 0) {
        if (guiasTimer.current) clearTimeout(guiasTimer.current);
        guiasTimer.current = setTimeout(() => {
          guiasTimer.current = null;
          if (sessao === sessaoId.current && uid === userIdRef.current && enviarGuiasRef.current) enviarGuiasRef.current();
        }, 20000);
      }
    }
  };
  enviarGuiasRef.current = enviarGuiasPendentes;
  const pinMigradoGuia = pinSrv.uid === userId && pinSrv.estado === "ok" && pinSrv.dados.pin_migrado === true && pinSrv.dados.pin_seguro_disponivel === true;
  const guiasVistos = () => {
    const r = { ...(state.guiasVisualizados || {}) };
    Object.keys(guiasSessao).forEach(k => { r[k] = Math.max(Number(r[k]) || 0, Number(guiasSessao[k]) || 0); });
    return r;
  };
  const handleFecharGuia = (guia, voltarA) => {
    setGuiasSessao(prev => ({ ...prev, [guia.id]: Math.max(Number(prev[guia.id]) || 0, guia.versao) }));
    if (guiasPendentes.current.uid !== userId) guiasPendentes.current = { uid: userId, itens: {} };
    guiasPendentes.current.itens[guia.id] = Math.max(Number(guiasPendentes.current.itens[guia.id]) || 0, guia.versao);
    enviarGuiasPendentes();
    setGuiaAtivo(null);
    if (voltarA) setScreen(voltarA);
  };
  // Janela do guia aberto (usada também nos ecrãs de pagamento, que não passam pelo corpo principal).
  const renderGuia = () => {
    if (!guiaAtivo) return null;
    const g = GUIAS.find(x => x.id === guiaAtivo.id);
    return g ? <GuiaPlayer key={g.id} guia={g} onFechar={() => handleFecharGuia(g, guiaAtivo.voltarA)} /> : null;
  };
  const abrirComoPagar = (cfgBai && !isAdmin) ? () => setGuiaAtivo({ id: "pagamento-referencia", modo: "manual" }) : null;
  // Guia automático: só depois de autenticação, perfil lido, setup, PIN desbloqueado e termos aceites; no ecrã do
  // guia; nunca por cima de modais efectivamente activos (avisos prioritários, pagamento, avaliação, notificações…);
  // no máximo um por entrada; só de funcionalidades disponíveis. 
  const podeMostrarGuia = !!userId && !aCarregar && authReady && perfilLido && state.setup && !bloqueado && !definirPin &&
    termosVerif.estado === "ok" && termosVerif.uid === userId &&
    !(trialExpired || mostrarPagarJa || mostrarParabens || mostrarAvaliacao || mostrarPartilhaInstagram || mostrarNotificacoes) &&
    !avisoPrioritario && !guiaAtivo && !guiaAutoMostrado.current;
  const guiaAuto = podeMostrarGuia
    ? (guiasDisponiveis({ reinicioOk, pagamentosOk: cfgBai, convitesOk, admin: isAdmin, condicao: condicaoSrv, webPushOk, pinSeguroOk: pinMigradoGuia, eliminacaoOk }).find(x => !x.semAuto && !guiaVisto(guiasVistos(), x) && screen === (x.ecra || "dashboard")) || null)
    : null;
  const guiaAutoId = guiaAuto ? guiaAuto.id : null;
  useEffect(() => {
    if (!guiaAutoId) return;
    const t = setTimeout(() => { guiaAutoMostrado.current = true; setGuiaAtivo({ id: guiaAutoId, modo: "auto" }); }, 900);
    return () => clearTimeout(t);
  }, [guiaAutoId]);
  // Guia de pagamento por referência: abre sozinho, uma vez, quando o ecrã de pagamento aparece e o servidor indica o
  // modo bai_paga (prioridade a quem tem o acesso terminado). Fica sempre acessível em «Como pagar?» e nas Definições.
  const pagGuia = GUIAS.find(x => x.id === "pagamento-referencia");
  const guiaPagAuto = !!userId && perfilLido && !!state.setup && (trialExpired || mostrarPagarJa) && !requerVerificacao && cfgBai && !isAdmin &&
    !guiaAtivo && !guiaPagMostrado.current && !guiaVisto(guiasVistos(), pagGuia);
  useEffect(() => {
    if (!guiaPagAuto) return;
    const t = setTimeout(() => { guiaPagMostrado.current = true; setGuiaAtivo({ id: "pagamento-referencia", modo: "auto" }); }, 700);
    return () => clearTimeout(t);
  }, [guiaPagAuto]);

  // Pedido de avaliação — PRIORIDADE MAIS BAIXA de todas.
  // No trial: uma única vez, ao 7º dia. Depois do trial: espaçado (~30 dias).
  // Só aparece se NENHUM outro aviso/ecrã estiver ativo nesta sessão.
  useEffect(() => {
    if (!state.setup) return;
    // Não empilhar: cede a vez a todos os outros avisos e ecrãs.
    const algoAtivo =
      mostrarPagarJa || conviteMomento || conquistaModal ||
      (cicloPorConfirmar && !confirmacaoAdiada) ||
      (state.rendimentoVariavel && state.periodoSalarioConfirmado !== state.dataRecebimento) ||
      !!guiaAtivo;
    if (algoAtivo) return;

    if (!trialExpired) {
      // Durante o trial: uma vez, ao 7º dia
      if (!state.avaliacaoTrialFeita && trialDaysUsed >= 7) {
        setAvaliacaoManual(false);
        setMostrarAvaliacao(true);
      }
    } else {
      // Depois do trial: espaçado ~30 dias desde o último pedido
      const ultimo = state.ultimoPedidoAvaliacao;
      const diasDesde = ultimo ? daysSince(ultimo) : 999;
      if (diasDesde >= 30) {
        setAvaliacaoManual(false);
        setMostrarAvaliacao(true);
      }
    }
  }, [state.setup, trialDaysUsed, trialExpired, state.avaliacaoTrialFeita,
      guiaAtivo,
      mostrarPagarJa, conviteMomento, conquistaModal, cicloPorConfirmar, confirmacaoAdiada,
      state.rendimentoVariavel, state.periodoSalarioConfirmado, state.dataRecebimento, state.ultimoPedidoAvaliacao]);

  // Ecrã de carregamento enquanto verifica a sessão no Supabase
  if (aCarregar) {
    return (
      <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ marginBottom: 12 }}><Sol size={44} /></div>
          <div style={{ color: "#8A8070", fontSize: "0.9em" }}>A carregar…</div>
        </div>
      </div>
    );
  }

  // O perfil não pôde ser lido do servidor: nada do cache nem valores por omissão são mostrados ou gravados.
  if (userId && perfilFalhou && !perfilLido) {
    return (
      <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", padding: 24 }}>
        <div style={{ textAlign: "center", maxWidth: 340 }}>
          <div style={{ marginBottom: 12 }}><Sol size={44} /></div>
          <div style={{ fontSize: "1.1em", fontWeight: 800, color: "#E8E0D0", marginBottom: 8 }}>Não foi possível carregar os teus dados</div>
          <p style={{ color: "#A09880", fontSize: "0.9em", lineHeight: 1.6, marginBottom: 18 }}>
            Não alterámos nada. Verifica a ligação e tenta de novo; também voltamos a tentar sozinhos.
          </p>
          <button onClick={tentarPerfilDeNovo} disabled={aTentarPerfil} style={{ ...S.btn, opacity: aTentarPerfil ? 0.5 : 1 }}>
            {aTentarPerfil ? "A tentar…" : "Tentar de novo"}
          </button>
          <button onClick={handleLogout} style={{ width: "100%", background: "transparent", border: "1px solid #2A2A2A", borderRadius: 14, padding: "15px", color: "#E8E0D0", fontWeight: 700, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit", marginTop: 10 }}>
            Terminar sessão
          </button>
        </div>
      </div>
    );
  }

  // Segurança do PIN. Com o estado individual confirmado:
  //  • migrado (pin_migrado: true) → só o servidor valida, configura, altera e recupera; nunca o PIN antigo;
  //  • comprovadamente não migrado → funcionamento actual (PIN local), enquanto a migração estiver desactivada.
  // Com o estado desconhecido (a carregar ou erro) a app não abre: nunca se recorre ao PIN antigo.
  const precisaEstadoPin = !!userId && !!state.setup && perfilLido && !aCarregar && authReady;
  const pinPronto = pinSrv.uid === userId && pinSrv.estado === "ok";
  const pinMigrado = pinPronto && pinSrv.dados.pin_migrado === true;
  // Tabela de encaminhamento (indicador individual pin_migrado de klaco_pin_estado(); ter um PIN seguro configurado NÃO significa ter migrado):
  //  não migrado (configurado ou não) → sistema antigo no bloqueio; Definições oferece configurar (sem PIN seguro) ou alterar (com PIN seguro) se o sistema seguro estiver disponível;
  //  migrado → nunca o PIN antigo; valida só com klaco_pin_validar; validação indisponível → bloqueado com nova consulta; estado desconhecido → bloqueado.
  const pinSeguroModo = pinMigrado;
  const pinSeguroIndisp = pinMigrado && pinSrv.dados.pin_seguro_disponivel !== true;
  if (precisaEstadoPin && (!pinPronto || pinSeguroIndisp)) {
    return (
      <div style={S.app}>
        <PinEstadoScreen erro={(pinSrv.estado === "erro" && pinSrv.uid === userId) || pinSeguroIndisp}
          onTentar={() => { setPinSrv({ estado: "a_carregar", dados: null, uid: userId }); carregarPin(); }} onSair={handleLogout} />
      </div>
    );
  }
  if (precisaEstadoPin && pinSeguroModo) {
    if (!pinSrv.dados.pin_configurado) {
      return (
        <div style={S.app}>
          <PinSeguroScreen key="cfg" finalidade="configurar_pin" uid={userId} onConcluido={async () => { await carregarPin(); setPinSessaoOk(userId); }} onSair={handleLogout} />
        </div>
      );
    }
    if (pinSessaoOk !== userId) {
      if (pinFluxo === "recuperar_pin") {
        return (
          <div style={S.app}>
            <PinSeguroScreen key="rec" finalidade="recuperar_pin" uid={userId} onConcluido={async () => { await carregarPin(); setPinSessaoOk(userId); setPinFluxo(null); }} onFechar={() => setPinFluxo(null)} />
          </div>
        );
      }
      return (
        <div style={S.app}>
          <PinScreen modo="entrar" biometriaAtiva={state.biometriaAtiva} validar={validarPinApp}
            info={{ bloqueado: pinSrv.dados.bloqueado, bloqueadoAte: pinSrv.dados.bloqueado_ate, restantes: pinSrv.dados.tentativas_restantes }}
            onEntrar={() => setPinSessaoOk(userId)} onEsqueci={() => setPinFluxo("recuperar_pin")} onBiometria={handleBiometria} />
        </div>
      );
    }
  } else {
    // Ecrã de PIN — definir (após setup, se ainda não tem PIN) ou entrar (ao reabrir)
    // Verificação centralizada e robusta: se fez setup mas não tem PIN, define agora.
    if ((definirPin || (state.setup && !state.pin)) && !bloqueado) {
      return (
        <div style={S.app}>
          <PinScreen modo="definir" onDefinir={handleDefinirPin} />
        </div>
      );
    }
    if (bloqueado) {
      return (
        <div style={S.app}>
          <PinScreen modo="entrar" pinCorreto={state.pin} biometriaAtiva={state.biometriaAtiva}
            onEntrar={handleEntrarPin} onEsqueci={handleEsqueciPin} onBiometria={handleBiometria} />
        </div>
      );
    }
  }

  // Documentos legais: a app só abre com a versão vigente aceite (estado "ok").
  // Ordem: carregamento → PIN (criar ou desbloquear, acima) → esta verificação → qualquer outro ecrã
  // (pagamento, teste terminado, painel). O resultado só vale para o utilizador a que pertence.
  const termosOk = termosVerif.estado === "ok" && termosVerif.uid === userId;
  if (userId && screen !== "auth" && !termosOk) {
    if (termosVerif.estado === "por_aceitar" && termosVerif.uid === userId) {
      return (
        <div style={S.app}>
          <AceitarTermosModal key={termosVerif.versao} versao={termosVerif.versao} docs={docsLegaisVigentes}
            onAceite={() => setTermosTentativa(t => t + 1)} onSair={handleLogout} />
        </div>
      );
    }
    return (
      <div style={S.app}>
        <div style={{ ...S.modalOverlay, zIndex: 2500 }}>
          <div style={{ ...S.modalCard, textAlign: "center" }}>
            <div style={{ marginBottom: 12 }}><Sol size={40} /></div>
            {termosVerif.estado === "erro" && termosVerif.uid === userId ? (
              <>
                <div style={{ ...S.logo, fontSize: "1.1em", marginBottom: 8 }}>Não foi possível continuar</div>
                <p style={{ fontSize: "0.9em", color: "#A09880", lineHeight: 1.6, marginBottom: 18 }}>
                  Não conseguimos confirmar os documentos legais. Verifica a internet e tenta de novo.
                </p>
                <button onClick={() => setTermosTentativa(t => t + 1)} style={S.btn}>Tentar de novo</button>
                <button onClick={handleLogout}
                  style={{ width: "100%", background: "transparent", border: "none", color: "#BDB3A0", fontSize: 14, cursor: "pointer", fontFamily: "inherit", marginTop: 12, padding: 6 }}>
                  Sair da conta
                </button>
              </>
            ) : (
              <p style={{ fontSize: "0.9em", color: "#A09880" }}>Um momento…</p>
            )}
          </div>
        </div>
      </div>
    );
  }


  const estiloBase = `
          @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; }
          input { -webkit-appearance: none; }
          @keyframes slideUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        `;
  continuarPagRef.current = continuarAposPagamento;
  // Pagamento confirmado pelo servidor: mensagem breve, nova validade (da condição oficial) e saída para o Dashboard.
  if (pagConfirmado && pagConfirmado.uid === userId) {
    const f = pagConfirmado.fase;
    const validade = f === "ok" ? dataCurta(infoAcesso.ate) : null;
    return (
      <div style={S.app}>
        <style>{estiloBase}</style>
        <div style={S.setup}><div style={{ ...S.setupCard, textAlign: "center" }}>
          <div style={{ marginBottom: 12 }}><Icone nome="check" size={44} color="#22C55E" /></div>
          <div style={{ ...S.logo, marginBottom: 8 }}>Pagamento confirmado</div>
          {f === "a_actualizar" && <p style={{ fontSize: "0.92em", color: "#A09880", lineHeight: 1.6 }}>A actualizar o teu acesso…</p>}
          {f === "ok" && (
            <>
              <p style={{ fontSize: "0.92em", color: "#A09880", lineHeight: 1.6, marginBottom: 6 }}>
                {nomePlanoSrv ? `Plano ${nomePlanoSrv}` : "A tua subscrição está activa"}{validade ? ` · válido até ${validade}` : ""}
              </p>
              <p style={{ fontSize: "0.8em", color: "#8A8070", marginBottom: 18 }}>A abrir o Dashboard…</p>
              <button onClick={continuarAposPagamento} style={S.btn}>Continuar</button>
            </>
          )}
          {f === "por_actualizar" && (
            <>
              <p style={{ fontSize: "0.9em", color: "#A09880", lineHeight: 1.6, marginBottom: 18 }}>
                O teu pagamento está confirmado, mas ainda não conseguimos actualizar o teu acesso aqui. Não precisas de pagar outra vez.
              </p>
              <button onClick={atualizarAposPagamento} style={S.btn}>Tentar de novo</button>
              <button onClick={continuarAposPagamento} style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.88em", cursor: "pointer", fontFamily: "inherit", marginTop: 10, padding: 8 }}>Continuar</button>
            </>
          )}
        </div></div>
      </div>
    );
  }
  // O perfil diz que o acesso terminou, mas o servidor ainda não confirmou: nunca se declara «expirado» por falta de
  // resposta nem se concede acesso novo. Os dados financeiros ficam guardados.
  if (semConfirmacao) {
    return (
      <div style={S.app}>
        <style>{estiloBase}</style>
        <div style={S.setup}><div style={{ ...S.setupCard, textAlign: "center" }}>
          <div style={{ marginBottom: 12 }}><Sol size={40} /></div>
          {acessoComFalha ? (
            <>
              <div style={{ ...S.logo, fontSize: "1.1em", marginBottom: 8 }}>Não conseguimos confirmar o teu acesso</div>
              <p style={{ fontSize: "0.9em", color: "#A09880", lineHeight: 1.6, marginBottom: 18 }}>
                Sem ligação ao servidor não sabemos o estado da tua subscrição. Não perdeste nada: os teus dados estão guardados. Verifica a internet e tenta de novo.
              </p>
              <button onClick={() => { setAcessoSrv(prev => ({ ...prev, estado: "a_carregar" })); carregarAcesso(); }} style={S.btn}>Tentar de novo</button>
              <p style={{ fontSize: "0.8em", color: "#8A8070", lineHeight: 1.6, marginTop: 16 }}>
                Precisas de ajuda? <a href={`mailto:${CONTACTOS.suporte}`} style={{ color: "#F59E0B", textDecoration: "none", fontWeight: 600 }}>{CONTACTOS.suporte}</a>
              </p>
              <button onClick={handleTrocarConta} style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", marginTop: 8, padding: 8 }}>Iniciar sessão com outra conta</button>
            </>
          ) : <p style={{ fontSize: "0.9em", color: "#A09880" }}>A confirmar o teu acesso…</p>}
        </div></div>
      </div>
    );
  }
  // «Requer verificação»: orientação e contacto com o suporte; sem pagamento forçado e sem eliminar dados.
  if (requerVerificacao) {
    return (
      <div style={S.app}>
        <style>{estiloBase}</style>
        <div style={S.setup}><div style={{ ...S.setupCard, textAlign: "center" }}>
          <div style={{ marginBottom: 12 }}><Icone nome="shield" size={44} color="#F59E0B" /></div>
          <div style={{ ...S.logo, marginBottom: 8 }}>A tua conta precisa de verificação</div>
          <p style={{ fontSize: "0.92em", color: "#A09880", lineHeight: 1.6, marginBottom: 14 }}>
            Há uma situação na tua conta que a nossa equipa precisa de confirmar. Os teus dados estão guardados e não foram apagados. Não precisas de pagar nada para isto.
          </p>
          <a href={`https://wa.me/${CONTACTOS.whatsapp}`} target="_blank" rel="noopener noreferrer"
            style={{ display: "block", background: "#22C55E", borderRadius: 14, padding: "15px", textDecoration: "none", color: "#052E16", fontWeight: 800, marginBottom: 10 }}>Falar com o suporte no WhatsApp</a>
          <p style={{ fontSize: "0.8em", color: "#8A8070", lineHeight: 1.6, marginBottom: 12 }}>
            Ou por e-mail: <a href={`mailto:${CONTACTOS.suporte}`} style={{ color: "#F59E0B", textDecoration: "none", fontWeight: 600 }}>{CONTACTOS.suporte}</a>
          </p>
          <button onClick={() => { setAcessoSrv(prev => ({ ...prev, estado: "a_carregar" })); carregarAcesso(); }} style={S.btn}>Verificar de novo</button>
          <button onClick={handleTrocarConta} style={{ width: "100%", background: "transparent", border: "none", color: "#8A8070", fontSize: "0.85em", textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", marginTop: 8, padding: 8 }}>Iniciar sessão com outra conta</button>
        </div></div>
      </div>
    );
  }

  // Pagamento durante um acesso válido (teste em curso: pagar já; subscrição ou acesso por recompensa: renovar).
  // Preços, método e estado dos pedidos vêm SEMPRE do servidor.
  if (mostrarPagarJa && !trialExpired) {
    return (
      <div style={S.app}>
        <style>{estiloBase}</style>
        <TrialExpiredScreen
          planoInicial={state.planoEscolhido}
          dentroDoTeste={condicaoSrv ? condicaoSrv === "trial_activo" : !contaPaga}
          renovacao={condicaoSrv ? (condicaoSrv === "subscricao_activa" || condicaoSrv === "acesso_recompensa") : contaPaga}
          diasRestantes={trialDaysLeft}
          onFechar={() => setMostrarPagarJa(false)}
          onVoltarDefinicoes={() => { setMostrarPagarJa(false); setScreen("settings"); }}
          cfg={cfgAtual} uid={userId} onRecarregarConfig={carregarCfgPag} onConfirmado={handlePagamentoConfirmado} onComoPagar={abrirComoPagar}
        />
        {renderGuia()}
      </div>
    );
  }

  // Acesso terminado (confirmado pelo servidor): pagar para recuperar o acesso. Nunca bloqueia a recuperação.
  if (trialExpired && screen !== "setup") {
    return (
      <div style={S.app}>
        <style>{estiloBase}</style>
        {screen === "eliminarConta" && userId ? (
          <EliminarContaScreen key={`elim-exp-${userId}`} uid={userId} onVoltar={() => setScreen("dashboard")} onEliminada={handleContaEliminada} onGuia={() => setGuiaAtivo({ id: "eliminacao-conta", modo: "manual" })} />
        ) : <TrialExpiredScreen
          planoInicial={state.planoEscolhido}
          subscricaoExpirada={condicaoSrv ? condicaoSrv === "acesso_expirado" : subscricaoExpirada}
          onTrocarConta={handleTrocarConta}
          onEliminarConta={userId && !isAdmin ? () => setScreen("eliminarConta") : null}
          cfg={cfgAtual} uid={userId} onRecarregarConfig={carregarCfgPag} onConfirmado={handlePagamentoConfirmado} onComoPagar={abrirComoPagar}
        />}
        {renderGuia()}
      </div>
    );
  }

  // Which tabs show the bottom nav
  const showNav = ["dashboard","goals","settings","charts","convite","editarDados","todasDespesas","todasEntradas","addEntrada","etiquetas","guias"].includes(screen);
  const navActive = screen === "charts" ? "charts"
    : screen === "goals" ? "goals"
    : ["settings","editarDados","todasDespesas","todasEntradas","etiquetas","convite","guias"].includes(screen) ? "settings"
    : "dashboard";

  return (
    <div style={S.app}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; }
        input { -webkit-appearance: none; }
        button:active { opacity: 0.8; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes slideUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        ::-webkit-scrollbar { width: 3px; }
        ::-webkit-scrollbar-thumb { background: #2A2A2A; }
      `}</style>

      {screen === "auth"       && <AuthScreen onAuth={handleAuth} />}
      {screen === "setup"      && <SetupScreen onComplete={handleSetupDone} />}
      {screen === "dashboard"  && (
        <>
          <DashboardScreen
            state={state}
            onAddExpense={() => setScreen("add")}
            onAddEntrada={() => setScreen("addEntrada")}
            onOpenCharts={() => setScreen("charts")}
            onOpenGoals={() => setScreen("goals")}
            onSettings={() => setScreen("settings")}
            onOpenConvite={() => setScreen("convite")}
            notifNaoLidas={notificacoes.filter(n => n.lida !== true).length}
            onAbrirNotificacoes={abrirNotificacoes}
            bannerPagar={state.setup && !isAdmin && !trialExpired && (acessoOk ? emTrialSrv : !contaPaga)
              ? <BannerPagarJa dias={trialDaysLeft} onPagar={() => setMostrarPagarJa(true)} />
              : null}
            onConfirmarPagamento={() => setConfirmacaoAdiada(false)}
          />
          {/* Chegou o dia do pagamento: confirmar o recebimento para abrir o novo período (uma única vez) */}
          {cicloPorConfirmar && !confirmacaoAdiada && (
            <ConfirmarPagamentoModal key={finApp.fim} fin={finApp} salarioAnterior={state.salario} diaPagamento={state.diaPagamento}
              onConfirmar={handleConfirmarCiclo} onAdiar={() => setConfirmacaoAdiada(true)} />
          )}
          {/* Confirmação de rendimento — só para quem tem rendimento variável, quando muda o período */}
          {state.setup && !cicloPorConfirmar && state.rendimentoVariavel && state.periodoSalarioConfirmado !== state.dataRecebimento && (
            <ConfirmarSalarioModal salarioAnterior={state.salario} onConfirmar={handleConfirmarSalario} />
          )}
          {/* Dica de registo — aparece no 2º/3º dia de uso, uma vez */}
          {state.setup && !state.dicaRegistoMostrada && trialDaysUsed >= 1 && trialDaysUsed <= 3 && (
            <div style={{ padding: "0 16px 12px" }}>
              <div style={{ background: "#141000", border: "1px solid #2A2010", borderRadius: 14, padding: "16px", display: "flex", alignItems: "flex-start", gap: 12 }}>
                <Sol size={26} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "0.9em", fontWeight: 700, color: "#E8E0D0", marginBottom: 3 }}>Faz o teu número ficar mais certo</div>
                  <div style={{ fontSize: "0.82em", color: "#A09880", lineHeight: 1.5 }}>Sempre que gastas, regista. Quanto mais registas, mais real fica o que podes gastar.</div>
                </div>
                <button onClick={handleDispensarDica}
                  style={{ background: "transparent", border: "none", color: "#BDB3A0", cursor: "pointer", flexShrink: 0, fontFamily: "inherit", padding: 4 }}><Icone nome="x" size={18} /></button>
              </div>
            </div>
          )}
          {/* Espaço para a barra de navegação fixa não tapar o conteúdo do fim */}
          <div style={{ height: "calc(90px + env(safe-area-inset-bottom, 0px))" }} />
        </>
      )}
      {screen === "admin"      && isAdmin && <AdminScreen onBack={() => setScreen("settings")} onGuia={() => setGuiaAtivo({ id: "administracao", modo: "manual" })} />}
      {screen === "settings"   && <SettingsScreen docsLegais={docsLegaisVigentes} state={state} onBack={() => setScreen("dashboard")} onAlterarPin={(pinPronto && pinSrv.dados.pin_configurado && pinSrv.dados.pin_seguro_disponivel) ? () => setScreen("alterarPin") : null} onConfigurarPin={(pinPronto && !pinSrv.dados.pin_migrado && !pinSrv.dados.pin_configurado && pinSrv.dados.pin_seguro_disponivel) ? () => setScreen("configurarPin") : null} onEliminarConta={() => setScreen("eliminarConta")} onEditarDados={() => setScreen("editarDados")} reinicioOk={reinicioOk} onReiniciar={() => setScreen("reiniciar")} onGuias={() => setScreen("guias")} onConvidarAmigos={convidarPorWhatsApp} onVerDespesas={() => setScreen("todasDespesas")} onVerEntradas={() => setScreen("todasEntradas")} onOpenConvite={() => setScreen("convite")} onVerEtiquetas={() => setScreen("etiquetas")} onOpenPlano={() => setMostrarPagarJa(true)} planoSub={textoPlano + (pagamentoPendenteSrv ? " · pagamento por confirmar" : "")} acesso={infoAcesso} onOpenAvaliacao={() => { setAvaliacaoManual(true); setMostrarAvaliacao(true); }} isAdmin={isAdmin} onOpenAdmin={() => setScreen("admin")} onLogout={handleLogout} diasTeste={trialDaysLeft}
                                     pushCtx={userId ? { uid: userId, sessao: () => ({ uid: userIdRef.current, sessao: sessaoId.current }), mesma: mesmaSessao } : null} onPushDisponivel={setWebPushOk} onGuiaPush={() => setGuiaAtivo({ id: "notificacoes", modo: "manual" })} />}
      {screen === "configurarPin" && <PinSeguroScreen key="cfg2" finalidade="configurar_pin" uid={userId} onConcluido={async () => { await carregarPin(); setPinSessaoOk(userId); setScreen("settings"); }} onFechar={() => setScreen("settings")} onGuia={() => setGuiaAtivo({ id: "seguranca-pin", modo: "manual" })} />}
      {screen === "alterarPin" && <PinSeguroScreen key="alt" finalidade="alterar_pin" uid={userId} onConcluido={carregarPin} onFechar={() => setScreen("settings")} onGuia={() => setGuiaAtivo({ id: "seguranca-pin", modo: "manual" })} />}
      {screen === "eliminarConta" && <EliminarContaScreen key="elim" uid={userId} onVoltar={() => setScreen("settings")} onEliminada={handleContaEliminada} onGuia={() => setGuiaAtivo({ id: "eliminacao-conta", modo: "manual" })} />}
      {screen === "etiquetas"  && <EtiquetasScreen etiquetasCustom={state.etiquetasCustom || {}} onDelete={handleDeleteEtiqueta} onBack={() => setScreen("settings")} />}
      {screen === "editarDados" && <EditarDadosScreen state={state} onSave={handleSettingsSave} onBack={() => setScreen("settings")} reinicioOk={reinicioOk} onReiniciar={() => setScreen("reiniciar")} />}
      {screen === "reiniciar"   && <ReiniciarVidaFinanceiraScreen state={state} pendente={reinicioPendente} onVoltar={() => setScreen("settings")} onExecutar={handleReiniciar} onVerificar={handleVerificarReinicio} onConcluir={() => setScreen("dashboard")} />}
      {screen === "guias"       && <GuiasScreen guias={ordenarGuias(guiasDisponiveis({ reinicioOk, pagamentosOk: cfgBai, convitesOk, admin: isAdmin, condicao: condicaoSrv, webPushOk, pinSeguroOk: pinMigradoGuia, eliminacaoOk }), condicaoSrv)} visualizados={guiasVistos()} mostrarFaqConvites={!!convitesOk} onBack={() => setScreen("settings")}
                                     onVer={(g) => { if (g.ecra && g.ecra !== screen) setScreen(g.ecra); setGuiaAtivo({ id: g.id, modo: "manual", voltarA: "guias" }); }} />}
      {screen === "convite"     && <ConviteScreen convite={convite.uid === userId ? convite : { estado: "a_carregar" }} diasAtivos={diasAtivos} onBack={() => setScreen("dashboard")} onRecarregar={carregarConvite} onFaq={() => setScreen("guias")} onObterCodigo={obterCodigoConvite} />}
      {screen === "add"        && <AddExpenseScreen onSave={handleAddExpense} onBack={() => setScreen("dashboard")}
                                    despesasAnteriores={state.despesas}
                                    etiquetasCustom={state.etiquetasCustom || {}}
                                    saldoRestante={finApp.saldoReal} />}
      {screen === "addEntrada" && <AddEntradaScreen onSave={handleAddEntrada} onBack={() => setScreen("dashboard")} />}
      {screen === "todasDespesas" && <AllDespesasScreen despesas={state.despesas} onEdit={handleEditExpense} onDelete={handleDeleteExpense} onBack={() => setScreen("settings")} />}
      {screen === "todasEntradas" && <AllEntradasScreen entradas={state.entradasExtra || []} onEdit={handleEditEntrada} onDelete={handleDeleteEntrada} onBack={() => setScreen("settings")} onAdd={() => setScreen("addEntrada")} />}
      {screen === "goals"      && <GoalsScreen state={state} onBack={() => setScreen("dashboard")} onSaveGoal={handleSaveGoal} onDeleteGoal={handleDeleteGoal} onAddToGoal={handleAddToGoal} onUpdateGoal={handleUpdateGoal} />}
      {screen === "charts"     && <ChartsScreen state={state} onBack={() => setScreen("dashboard")} />}

      {/* Modal de conquista — dias 1, 7, 14, 30, 60 */}
      {conquistaModal && !conviteMomento && (
        <ConquistaModal
          nivel={nivelAtual}
          diasAtivos={diasAtivos}
          inviteCode={codigoConvite}
          onPartilhar={() => setConquistaModal(false)}
          onFechar={() => setConquistaModal(false)}
        />
      )}

      {/* Momento de convite — após primeira despesa */}
      {conviteMomento && (
        <ConviteMomentoModal
          inviteCode={codigoConvite}
          onFechar={() => setConviteMomento(false)}
        />
      )}

      {/* Avaliação por estrelas — prioridade mais baixa; sempre dispensável */}
      {mostrarAvaliacao && (
        <AvaliacaoModal
          onEnviar={handleEnviarAvaliacao}
          onFechar={handleFecharAvaliacao}
          avaliacaoAnterior={state.ultimaAvaliacao}
        />
      )}

      {/* Parabéns — pagamento confirmado */}
      {mostrarParabens && (
        <ParabensPagamentoModal
          plano={state.planoAtivo}
          acessoAte={state.acessoAte}
          onFechar={() => { setMostrarParabens(false); setState(prev => ({ ...prev, parabensPagamentoVisto: true })); }}
        />
      )}

      {/* Perguntas frequentes (guias) */}
      {renderGuia()}

      {/* Notificações */}
      {mostrarNotificacoes && (
        <NotificacoesModal itens={notificacoes} onFechar={() => setMostrarNotificacoes(false)} onMarcarLidas={marcarLidas} onConvidar={() => { setMostrarNotificacoes(false); convidarPorWhatsApp(); }} />
      )}

      {/* Convite a partilhar no Instagram — só para 4-5 estrelas, uma vez */}
      {mostrarPartilhaInstagram && (
        <PartilharInstagramModal onFechar={() => setMostrarPartilhaInstagram(false)} />
      )}

      {/* Bottom Navigation */}
      {showNav && (
        <BottomNav
          active={navActive}
          onHome={() => setScreen("dashboard")}
          onGoals={() => setScreen("goals")}
          onCharts={() => setScreen("charts")}
          onSettings={() => setScreen("settings")}
        />
      )}
      <Analytics />
    </div>
  );
}

// ── PALETA ────────────────────────────────────────────────────────────────────
// Âmbar #F59E0B · Preto #080808 · Verde #22C55E · Areia #E8E0D0 · Vermelho #EF4444
// Regra: 80% preto, 15% âmbar, 5% verde/areia

// ── STYLES ────────────────────────────────────────────────────────────────────
const S = {
  app: { minHeight: "100vh", background: "#080808", fontFamily: "'Plus Jakarta Sans', sans-serif", color: "#E8E0D0", maxWidth: 480, margin: "0 auto" },
  screen: { minHeight: "100vh", overflowY: "auto", paddingTop: "calc(12px + env(safe-area-inset-top, 0px))", paddingBottom: "calc(120px + env(safe-area-inset-bottom, 0px))", animation: "slideUp 0.25s ease" },

  // Modais — overlay centrado sobre fundo escuro, com scroll se o conteúdo for alto
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", zIndex: 1000, overflowY: "auto" },
  modalCard: { width: "100%", maxWidth: 400, maxHeight: "90vh", overflowY: "auto", background: "#0F0F0F", border: "1px solid #222", borderRadius: 22, padding: "26px 22px", margin: "auto" },

  // Setup
  setup: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "#080808" },
  setupCard: { width: "100%", maxWidth: 400, background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 24, padding: "36px 28px" },
  logo: { fontSize: "1.15em", fontWeight: 800, color: "#F59E0B", marginBottom: 24, letterSpacing: "-0.02em" },
  stepDots: { display: "flex", gap: 6, marginBottom: 28, alignItems: "center" },
  setupTitle: { fontSize: "1.3em", fontWeight: 700, color: "#E8E0D0", lineHeight: 1.3, marginBottom: 8 },
  setupSub: { fontSize: "0.9em", color: "#8A8070", lineHeight: 1.6 },
  inputGroup: { display: "flex", alignItems: "center", gap: 12, background: "#080808", border: "1px solid #222", borderRadius: 16, padding: "12px 18px", marginTop: 12 },
  currency: { fontSize: "1em", color: "#F59E0B", fontWeight: 700 },
  bigInput: { flex: 1, background: "transparent", border: "none", outline: "none", fontSize: "2em", fontWeight: 800, color: "#E8E0D0", fontFamily: "inherit", width: "100%" },
  dateInput: { width: "100%", background: "#080808", border: "1px solid #222", borderRadius: 12, padding: "16px 18px", color: "#E8E0D0", fontSize: "1em", fontFamily: "inherit", outline: "none", marginTop: 6 },
  dateTip: { fontSize: "0.82em", color: "#9F9582", marginTop: 10, textAlign: "center" },
  preview: { marginTop: 20, display: "flex", flexDirection: "column", gap: 12 },
  previewRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.92em" },
  btn: { width: "100%", background: "#F59E0B", border: "none", borderRadius: 14, padding: "17px", color: "#000", fontSize: "1em", fontWeight: 800, cursor: "pointer", fontFamily: "inherit", letterSpacing: "-0.01em" },
  backBtnSetup: { background: "#080808", border: "1px solid #222", borderRadius: 14, padding: "17px 20px", color: "#8A8070", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: "0.95em" },

  // Validation
  valQuestion: { marginBottom: 24 },
  valQ: { fontSize: "0.95em", color: "#C8C0B0", lineHeight: 1.6, marginBottom: 12 },
  valOptions: { display: "flex", flexDirection: "column", gap: 10 },
  valOption: { background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 14, padding: "14px 18px", cursor: "pointer", fontFamily: "inherit", fontSize: "0.95em", textAlign: "left", transition: "all 0.2s" },
  valLabel: { fontSize: "0.8em", fontWeight: 700, letterSpacing: "0.08em", color: "#9F9582", display: "block", marginBottom: 6 },

  // Dashboard
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "24px 20px 14px" },
  headerSub: { fontSize: "0.75em", color: "#8A8070", marginTop: 3, letterSpacing: "0.04em" },
  iconBtn: { background: "transparent", border: "none", borderRadius: 10, padding: "8px", color: "#2A2A2A", cursor: "pointer", fontSize: "1.1em" },

  // Hero — O número que liberta
  heroCard: { margin: "10px 16px 20px", background: "linear-gradient(160deg,#141000,#0A0800)", border: "1px solid rgba(245,158,11,0.30)", borderRadius: 22, padding: "22px 22px 18px" },
  heroLabel: { fontSize: "0.72em", fontWeight: 700, letterSpacing: "0.14em", color: "#8A7040", marginBottom: 10 },
  heroAmount: { fontSize: "2.7em", fontWeight: 800, color: "#F59E0B", letterSpacing: "-0.03em", lineHeight: 1.05 },
  heroSub: { fontSize: "0.88em", color: "#6A5030", marginTop: 10 },
  heroDivider: { height: 1, background: "rgba(245,158,11,0.20)", margin: "16px 0 14px" },
  heroRow: { display: "flex", justifyContent: "space-between" },
  heroSmallLabel: { fontSize: "0.78em", color: "#9F9582", fontWeight: 600, marginBottom: 4 },
  heroSmall: { fontSize: "1em", fontWeight: 700, color: "#C8A040" },

  // Categories
  sectionLabel: { fontSize: "0.75em", fontWeight: 700, letterSpacing: "0.1em", color: "#9F9582", padding: "0 20px", marginBottom: 12 },
  categoryList: { display: "flex", flexDirection: "column", gap: 8, padding: "0 16px", marginBottom: 24 },
  categoryCard: { background: "#101010", border: "1px solid #1C1C1C", borderRadius: 18, padding: "14px 16px" },
  catHeader: { display: "flex", alignItems: "center", gap: 12, marginBottom: 12 },
  catEmoji: { fontSize: "1.3em", lineHeight: 1 },
  catName: { fontSize: "0.95em", fontWeight: 700, color: "#E8E0D0" },
  catLimit: { fontSize: "0.82em", color: "#9F9582", marginTop: 2 },
  barBg: { height: 5, background: "#1E1E1E", borderRadius: 3, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 2, transition: "width 0.5s ease" },
  overAlert: { fontSize: "0.82em", color: "#EF4444", marginTop: 8, fontWeight: 600 },

  // Expenses
  expenseList: { padding: "0 16px", marginBottom: 20, display: "flex", flexDirection: "column", gap: 6 },
  expenseRow: { display: "flex", alignItems: "center", gap: 12, background: "#0D0D0D", border: "1px solid #161616", borderRadius: 14, padding: "13px 16px" },
  expEmoji: { fontSize: "1.1em" },
  expDesc: { fontSize: "0.92em", fontWeight: 600, color: "#E8E0D0" },
  expDate: { fontSize: "0.78em", color: "#9F9582", marginTop: 2 },
  addBtn: { flex: 1, background: "#F59E0B", border: "none", borderRadius: 14, padding: "17px", color: "#000", fontWeight: 800, fontSize: "0.95em", cursor: "pointer", fontFamily: "inherit" },

  // Shared
  topBar: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 16px 16px" },
  backBtn: { background: "transparent", border: "1px solid #1A1A1A", borderRadius: 10, padding: "9px 16px", color: "#8A8070", cursor: "pointer", fontFamily: "inherit", fontSize: "0.88em" },
  screenTitle: { fontSize: "1em", fontWeight: 700, color: "#E8E0D0" },
  field: { marginBottom: 20 },
  label: { fontSize: "0.78em", fontWeight: 700, letterSpacing: "0.08em", color: "#8A8070", marginBottom: 8, display: "block" },
  input: { width: "100%", background: "#0D0D0D", border: "1px solid #1A1A1A", borderRadius: 12, padding: "15px 18px", color: "#E8E0D0", fontSize: "1em", fontFamily: "inherit", outline: "none" },
  inputPrefix: { position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", color: "#F59E0B", fontWeight: 700 },
  aiAvatar: { width: 34, height: 34, background: "linear-gradient(135deg,#F59E0B,#7A5A00)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.95em", flexShrink: 0, marginRight: 10, marginTop: 2 },
};
