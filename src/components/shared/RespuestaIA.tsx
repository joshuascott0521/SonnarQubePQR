import {
  ArrowLeft,
  ArrowRight,
  Edit3,
  File,
  FileText,
  Paperclip,
  Sparkles,
  SquarePen,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";

// Importaciones de Lexical
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { AutoFocusPlugin } from "@lexical/react/LexicalAutoFocusPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";

// Importaciones de Nodos de Lexical
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListItemNode, ListNode } from "@lexical/list";
import { CodeHighlightNode, CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";

import InitialContentPlugin from "../../Plugins/InitialContentPlugin";

// Importaciones de Estilos y Plugins
import { css } from "@emotion/css";
import ToolbarPlugin from "../../Plugins/ToolbarPlugin";
import type { EditorThemeClasses } from "lexical";
import EditablePlugin from "../../Plugins/EditablePlugin";
import CapturePlugin, {
  type CapturePluginApi,
} from "../../Plugins/CapturePlugin";
import { FirmarIA, IA } from "../../services/pqrServices";
import { showToast } from "../../utils/toastUtils";
import { ModalSelectFirma } from "./ModalSelectFirma";
import { ModalSellado } from "./ModalSellado";
import type { AnalisisIA, DetallePqr } from "../../interfaces/pqrInterfaces";
import { SkeletorDocIA } from "./SkeletorDocIA";
import ModalOtpIA from "./ModalOtpIA";
import { ImageNode } from "../../Plugins/ImageNode";
import { SvgNode } from "../../Plugins/SvgNode";

interface ModalRespuestaIAProps {
  isOpen: boolean;
  onClose: () => void;
  numeroRadicado?: string;
  pqrData?: DetallePqr;
}

/*=================== Funciones B64 -> HTML / HTML -> B64 ===================*/
function normalizeB64(input: string) {
  const s = input
    .trim()
    .replace(/^data:.*?;base64,/, "")
    .replace(/\s/g, "");
  return s.replace(/-/g, "+").replace(/_/g, "/");
}
function base64ToUtf8Html(b64: string): string {
  try {
    const clean = normalizeB64(b64);
    const binary = atob(clean);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return "";
  }
}
function utf8HtmlToBase64(html: string): string {
  const bytes = new TextEncoder().encode(html);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/*=================== Helpers de HTML e Estado ===================*/
function ensureHtmlDoc(html: string) {
  if (!html)
    return "<!doctype html><html><head><meta charset='utf-8'></head><body></body></html>";
  const hasHtml = /<html[\s\S]*?>/i.test(html);
  if (hasHtml) return html;
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <base href="${location.origin}/">
  </head>
  <body>${html}</body>
</html>`;
}

// Estados válidos: Proyectado, firmado, sellado
type EstadoDoc = "proyectado" | "firmado" | "sellado";
const normEstado = (s?: string): EstadoDoc => {
  const v = (s || "").trim().toLowerCase();
  if (v === "firmado") return "firmado";
  if (v === "sellado") return "sellado";
  return "proyectado";
};
const estadoToStep = (estado?: string): 0 | 1 | 2 => {
  switch (normEstado(estado)) {
    case "firmado":
      return 1;
    case "sellado":
      return 2;
    default:
      return 0;
  }
};
const isFirmado = (estado?: string) => normEstado(estado) === "firmado";

/*==========================================================================*/

const RespuestaIA = ({ isOpen, onClose, pqrData }: ModalRespuestaIAProps) => {
  const [, setRespuesta] = useState<AnalisisIA | null>(null);
  const [, setError] = useState<string | null>(null);
  const [plantillaHTML, setPlantillaHTML] = useState<string>("");
  const [respuestaId, setrespuestaId] = useState<string>("");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [loading, setLoading] = useState(true);

  const [archivos, setArchivos] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  //OBTENER ID DE USUARIO EN LOCALSTORAGE
  const getUsuarioId = (): string => {
    const userData = localStorage.getItem("userData");
    if (!userData) return "";
    try {
      const userStorage = JSON.parse(userData);
      return String(userStorage?.id ?? "");
    } catch {
      return "";
    }
  };

  //REFINA LA RESPUESTA DE LA IA
  const [ajusteIA, setAjusteIA] = useState("");
  const [isEditable, setIsEditable] = useState(false);
  const captureRef = useRef<CapturePluginApi>(null);

  const [step, setStep] = useState<0 | 1 | 2>(0);

  /* ======== MODALES Y CONTROL ======== */
  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false);
  const [isSelectModalOpen, setIsSelectModalOpen] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  /* ======== USUARIO EN SESIÓN ======== */
  const userData = localStorage.getItem("userData");
  if (!userData) return null;
  const user = JSON.parse(userData);
  const usuid = user?.id;
  if (!usuid) return null;

  /* ======== ESTADO DEL DOCUMENTO ======== */
  const [firmado, setFirmado] = useState(""); // "Proyectado" | "firmado" | "sellado"
  const [solicitudFirmaActiva, setSolicitudFirmaActiva] = useState(false);
  const [, setSolicitudFuncionario] = useState<string | null>(null);

  /* ======== FETCH RESPUESTA ======== */
  const fetchRespuesta = async () => {
    setLoading(true);
    if (!pqrData) return null;

    const idUser = getUsuarioId();
    try {
      const data = { pqrId: pqrData.id, usuarioId: idUser.toString() };
      setError(null);

      const res = await IA.generarRespuestaIA(data);

      if (res.success) {
        setRespuesta(res.data);
        setrespuestaId(res.data.id ?? "");

        const HtmlEditableRaw = base64ToUtf8Html(res.data.respuestaBody ?? "");
        setPlantillaHTML(HtmlEditableRaw);

        // Sincroniza estado y paso
        const estadoBack = res.data.estado ?? "";
        setFirmado(estadoBack);
        setStep(estadoToStep(estadoBack));

        return HtmlEditableRaw;
      } else {
        setError(res.message || "Ocurrió un error al obtener la respuesta");
        return null;
      }
    } catch (err) {
      console.error(err);
      setError("Error al conectar con el servidor");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const refinarRespuestaIA = async (ajusteIA: string) => {
    setLoading(true);
    try {
      const idUser = getUsuarioId();
      setAjusteIA("");

      const data = {
        pqrId: pqrData?.id,
        usuarioId: idUser?.toString(),
        newContextPromt: ajusteIA,
      };
      const res = await IA.refinarRespuestaIA(data);
      if (res.success) {
        const HtmlEditableRaw = base64ToUtf8Html(res.data.respuestaBody ?? "");
        setPlantillaHTML(HtmlEditableRaw);

        const estadoBack = res.data.estado ?? "";
        setFirmado(estadoBack);
        setStep(estadoToStep(estadoBack));

        setAjusteIA("");
        return HtmlEditableRaw;
      }
    } catch (error) {
      setAjusteIA("");
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      const html = await fetchRespuesta();
      if (html) setPlantillaHTML(html);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Se ejecuta cuando se abre la vista/modal y hay un PQR válido
  useEffect(() => {
    setAjusteIA("");
    if (isOpen && pqrData) {
      setLoading(true);
      fetchRespuesta();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pqrData]);

  // Si cambia 'firmado', asegura que el step nunca esté por debajo del estado mínimo
  useEffect(() => {
    const min = estadoToStep(firmado);
    setStep((prev) => (prev < min ? min : prev));
  }, [firmado]);

  /* ======== NAVEGACIÓN DE PASOS (con restricción) ======== */
  const handleNext = () => setStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : s));

  // No permitir bajar de minStep (ej. si está Firmado (1), no bajar a Proyectar (0))
  const handlePrev = () =>
    setStep((s) => {
      const minStep = estadoToStep(firmado);
      return s > minStep ? ((s - 1) as 0 | 1 | 2) : s;
    });

  /* ======== FIRMA ======== */
  const handleSign = async (firmaId: number, otp: string) => {
    try {
      const response = await FirmarIA.ConfirmarFirma(firmaId, otp);
      if (!response.success) throw new Error(response.error);

      setOtpError(null);
      setIsOtpModalOpen(false);

      // feedback inmediato
      setFirmado("firmado");
      setStep(1);

      await fetchRespuesta();

      showToast(
        "Firma verificada. Documento actualizado con la última proyección de IA.",
        "success"
      );
    } catch (err) {
      console.error("Error al validar otp:", err);
      setOtpError("El código ingresado es incorrecto.");
    }
  };

  const handleDeleteSign = () => {
    showToast("Firma Eliminada");
    // Si hay endpoint para revertir firma, invócalo y luego fetchRespuesta()
    setFirmado("proyectado");
    setStep(0);
  };

  const handleRequestSignature = ({ funcionario }: { funcionario: string }) => {
    if (solicitudFirmaActiva) {
      showToast("Ya existe una solicitud de firma en curso.");
      return;
    }
    setSolicitudFirmaActiva(true);
    setSolicitudFuncionario(funcionario);
  };

  /* ======== THEME / LEXICAL ======== */
  const theme: EditorThemeClasses = {
    ltr: css({ textAlign: "left" }),
    rtl: css({ textAlign: "right" }),
    paragraph: css({ margin: "0 0 1rem 0" }),
    quote: css({
      margin: "0 0 1rem 20px",
      borderLeft: "4px solid #ccc",
      paddingLeft: "16px",
    }),
    list: {
      nested: {
        listitem: css({ listStyleType: "disc" }),
      },
      ol: css({ paddingLeft: "2rem" }),
      ul: css({ paddingLeft: "2rem" }),
    },
    text: {
      bold: css({ fontWeight: "bold" }),
      italic: css({ fontStyle: "italic" }),
      underline: css({ textDecoration: "underline" }),
      strikethrough: css({ textDecoration: "line-through" }),
      underlineStrikethrough: css({
        textDecoration: "underline line-through",
      }),
      code: css({
        backgroundColor: "rgba(0, 0, 0, 0.05)",
        fontFamily: "monospace",
        padding: "1px 4px",
        borderRadius: "4px",
      }),
      highlight: css({ backgroundColor: "yellow" }),
      superscript: css({ verticalAlign: "super", fontSize: "smaller" }),
      subscript: css({ verticalAlign: "sub", fontSize: "smaller" }),
    },
    align: {
      center: css({ textAlign: "center" }),
      right: css({ textAlign: "right" }),
      left: css({ textAlign: "left" }),
      justify: css({ textAlign: "justify" }),
    },
    heading: {
      h1: css({ fontSize: "2rem", margin: "1rem 0", fontWeight: "normal" }),
      h2: css({ fontSize: "1.5rem", margin: "1rem 0", fontWeight: "normal" }),
      h3: css({ fontSize: "1.17rem", margin: "1rem 0", fontWeight: "normal" }),
      h4: css({ fontSize: "1rem", margin: "1rem 0", fontWeight: "normal" }),
      h5: css({ fontSize: "0.83rem", margin: "1rem 0", fontWeight: "normal" }),
      h6: css({ fontSize: "0.67rem", margin: "1rem 0", fontWeight: "normal" }),
    },
  };

  const initialConfig = {
    namespace: "RespuestaIA-1",
    theme,
    onError: (error: Error) => {
      console.error("Error en el editor Lexical:", error);
    },
    editable: isEditable,
    nodes: [
      HeadingNode,
      ListNode,
      ListItemNode,
      QuoteNode,
      CodeNode,
      CodeHighlightNode,
      AutoLinkNode,
      LinkNode,
      ImageNode,
      SvgNode,
    ],
  };

  if (!isOpen) return null;

  /* ======== GUARDAR (EDICIÓN MANUAL) ======== */
  const handleSave = async () => {
    setIsEditable(false);
    if (captureRef.current) setLoading(true);

    const htmlContent = captureRef.current?.getHtml?.();
    const HtmlEditable = utf8HtmlToBase64(htmlContent ?? "");
    console.log("🐦‍🔥🐦‍🔥", htmlContent);

    const data = {
      pqrId: pqrData?.id,
      nuevoRespuestaBody: HtmlEditable,
    };

    try {
      const res = await IA.crearRespuestaManual(data);
      if (res.success) {
        showToast("Respuesta Guardada.", "success");
      }
    } catch (error) {
      showToast("Error al guardar respuesta.", "error");
      console.error(error);
    } finally {
      fetchRespuesta();
      setLoading(false);
    }
  };

  const handleArchivos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nuevos = e.target.files ? Array.from(e.target.files) : [];
    const size = 5;
    const maxSizeBytes = size * 1024 * 1024;
    const archivosValidos = nuevos.filter((file) => {
      if (file.size > maxSizeBytes) {
        showToast(`El archivo "${file.name}" excede el límite de ${size} MB.`);
        return false;
      }
      return true;
    });

    setArchivos((prev) => [...prev, ...archivosValidos]);
    setInputKey((prev) => prev + 1);
  };

  const eliminarArchivo = (index: number) => {
    const copia = [...archivos];
    copia.splice(index, 1);
    setArchivos(copia);
  };

  /* ======== FOOTER ======== */
  const renderFooter = () => {
    const minStep = estadoToStep(firmado); // 0=Proyectado, 1=Firmado, 2=Sellado

    switch (step) {
      case 0:
        return (
          <div className="border-t bg-white px-6 py-4 flex-shrink-0">
            <div className="flex gap-4 items-center">
              {!isEditable && (
                <>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={ajusteIA}
                      onChange={(e) => setAjusteIA(e.target.value)}
                      placeholder="Añadir ajuste a la IA (ej.: 'Hazlo más formal')"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm resize-none h-8 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <button
                    onClick={() => refinarRespuestaIA(ajusteIA)}
                    disabled={loading || !ajusteIA.trim()}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors
    ${loading || !ajusteIA.trim()
                        ? "bg-blue-400 cursor-not-allowed text-white"
                        : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    Enviar
                  </button>
                </>
              )}
              {isEditable && <div className="flex-1"></div>}
              <div className="flex gap-3">
                {isEditable ? (
                  <button
                    onClick={handleSave}
                    disabled={loading}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors
    ${loading
                        ? "bg-green-400 cursor-not-allowed text-white"
                        : "bg-green-600 hover:bg-green-700 text-white"
                      }`}
                  >
                    <SquarePen className="w-4 h-4" />
                    Guardar
                  </button>
                ) : (
                  <button
                    onClick={() => setIsEditable(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-md hover:bg-orange-600 transition-colors text-sm font-medium"
                  >
                    <SquarePen className="w-4 h-4" />
                    Editar Manual
                  </button>
                )}
                {!isEditable && (
                  <button
                    onClick={() =>
                      setStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : s))
                    }
                    disabled={loading}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors
    ${loading
                        ? "bg-green-400 cursor-not-allowed text-white"
                        : "bg-green-600 hover:bg-green-700 text-white"
                      }`}
                  >
                    Siguiente
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      case 1:
        return (
          <div className="border-t bg-white px-6 py-4 flex-shrink-0">
            <div className="grid grid-cols-3 items-center">
              <div className="justify-self-start">
                <button
                  onClick={handlePrev}
                  disabled={step <= minStep} // ⬅️ no permitir volver si ya está en Firmado (minStep=1)
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium ${step <= minStep
                    ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                    : "bg-gray-200 hover:bg-gray-300"
                    }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Anterior
                </button>
              </div>
              <div className="justify-self-center">
                <div className="flex gap-3">
                  {isFirmado(firmado) ? (
                    <button
                      onClick={handleDeleteSign}
                      className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                      Eliminar Firma
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsOtpModalOpen(true)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition"
                    >
                      Firmar
                    </button>
                  )}
                </div>
              </div>
              <div className="justify-self-end">
                <button
                  onClick={() =>
                    setStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : s))
                  }
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium"
                >
                  Siguiente
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="border-t bg-white px-6 py-4 flex-shrink-0">
            <div className="grid grid-cols-3 items-center">
              <div className="justify-self-start">
                <button
                  onClick={handlePrev}
                  disabled={step - 1 < minStep} // ⬅️ no bajar por debajo del estado mínimo
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium ${step - 1 < minStep
                    ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                    : "bg-gray-200 hover:bg-gray-300"
                    }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Anterior
                </button>
              </div>
              <div className="justify-self-center">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 text-white py-2 bg-blue-600 rounded-md hover:bg-blue-700 text-sm font-medium"
                >
                  <Paperclip className="w-4 h-4" />
                  Agregar soporte a respuesta PDF
                </button>
                <input
                  key={inputKey}
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  multiple
                  className="hidden"
                  onChange={handleArchivos}

                />
              </div>
              <div className="justify-self-end">
                <button
                  onClick={() => setIsConfirmModalOpen(true)}
                  className="bg-green-500 text-white font-semibold px-4 flex items-center gap-2 py-2 rounded-lg text-sm hover:bg-green-600 transition"
                >
                  <Stamp />
                  Sellar y finalizar
                </button>
              </div>
            </div>
          </div>
        );
    }
  };

  /* ==================== UI ==================== */
  return (
    <div>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[95vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between pt-[10px] pr-[7px] pb-[9px] pl-[20px] border-b bg-gray-100 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 text-blue-800 rounded-sm flex items-center justify-center">
                <Sparkles />
              </div>
              <h2 className="text-base font-medium text-gray-800">
                Proyectar respuesta con agente IA - No. Radicado{" "}
                {pqrData?.consecutivo}
              </h2>
            </div>
            <div className="w-1/2 whitespace-nowrap overflow-hidden text-ellipsis">
              <span className="text-gray-700" title={pqrData?.asunto}>
                {pqrData?.asunto}
              </span>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className=" bg-gray-100 flex-grow ">
            {/* Pasos */}
            <div className="relative flex justify-center gap-40 py-6">
              <div className=" left-0 right-0 h-0.5 bg-gray-300 z-0 mx-[346px] my-0 absolute top-[52px]" />
              {/* Paso 0: Proyección */}
              <div className="flex flex-col items-center gap-2 z-10">
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center
                      ${step >= 0 ? "bg-blue-600" : "bg-gray-400"
                    } transition-colors`}
                >
                  <FileText className="w-7 h-7 text-white" />
                </div>
                <span className="text-sm font-medium text-gray-700">
                  Proyectar
                </span>
              </div>
              {/* Paso 1: Firmado */}
              <div className="flex flex-col items-center gap-2 z-10">
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center
                      ${step >= 1 ? "bg-blue-600" : "bg-gray-400"
                    } transition-colors`}
                >
                  <Edit3 className="w-7 h-7 text-white" />
                </div>
                <span className="text-sm font-medium text-gray-700">
                  Firmar
                </span>
              </div>
              {/* Paso 2: Sellado*/}
              <div className="flex flex-col items-center gap-2 z-10">
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center
                      ${step >= 2 ? "bg-blue-600" : "bg-gray-400"
                    } transition-colors`}
                >
                  <Stamp className="w-7 h-7 text-white" />
                </div>
                <span className="text-sm font-medium text-gray-700">
                  Sellar
                </span>
              </div>
            </div>

            {/* Document Content */}
            <div className="mx-6 bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden h-max max-h-[500px] mb-[11px]">
              {isEditable ? (
                // ======= MODO EDICIÓN (Lexical) =======
                <LexicalComposer initialConfig={initialConfig}>
                  <div className="relative">
                    <>
                      <ToolbarPlugin />
                      <hr />
                    </>
                    <RichTextPlugin
                      contentEditable={
                        <div className="p-4 h-max">
                          <ContentEditable
                            className={css({
                              height: 500,
                              maxHeight: 500,
                              overflowY: "auto",
                              fontSize: "15px",
                              outline: "none",
                              resize: "none",
                              cursor: "text",
                              opacity: loading ? 0 : 1,
                            })}
                            aria-hidden={loading ? "true" : "false"}
                          />
                        </div>
                      }
                      ErrorBoundary={LexicalErrorBoundary}
                    />
                    <HistoryPlugin />
                    <AutoFocusPlugin />

                    {loading && (
                      <div className="absolute inset-0 p-4 pointer-events-none z-10">
                        <div className="h-[500px]">
                          <SkeletorDocIA />
                        </div>
                      </div>
                    )}

                    {!loading && (
                      <InitialContentPlugin
                        key={plantillaHTML?.length || 0}
                        initialHtml={plantillaHTML}
                      />
                    )}

                    <EditablePlugin isEditable={true} />
                    <CapturePlugin ref={captureRef} />
                  </div>
                </LexicalComposer>
              ) : (
                // ======= MODO LECTURA (IFRAME) =======
                <div className="relative">
                  {loading ? (
                    // Mientras carga: OCULTA el iframe y muestra solo el skeletor con altura fija
                    <div className="p-4">
                      <div className="h-[500px]">
                        <SkeletorDocIA />
                      </div>
                    </div>
                  ) : (
                    // Cuando termina de cargar: renderiza el iframe
                    <iframe
                      ref={iframeRef}
                      title="Vista previa respuesta IA"
                      key={`${respuestaId}-${plantillaHTML?.length || 0}`}
                      srcDoc={ensureHtmlDoc(plantillaHTML)}
                      className="w-full h-[500px] border-0"
                      // Seguridad: sin scripts. Si los necesitas, cambia a sandbox="allow-scripts"
                      sandbox=""
                    />
                  )}

                  <div className="mt-0 ml-7">
                    <div className="flex gap-2  flex-wrap py-2 items-center">
                      {archivos.length > 0 ? (
                        archivos.map((archivo, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-2 bg-gray-50 border border-gray-300 rounded-full cursor-default px-3 py-1 max-w-[189px] flex-shrink-0"
                            title={archivo.name}
                          >
                            <File className="w-4 h-4 text-gray-700" />
                            <p className="text-sm text-gray-800 truncate flex-1">
                              {archivo.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => eliminarArchivo(index)}
                              className="text-red-500 hover:text-red-600 transition-colors"
                              aria-label="Eliminar archivo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className=""></div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          {renderFooter()}
          <ModalOtpIA
            isOpen={isOtpModalOpen}
            onClose={() => setIsOtpModalOpen(false)}
            onSign={handleSign}
            otpError={otpError}
            setOtpError={setOtpError}
            respuestaId={respuestaId}
          />
          <ModalSelectFirma
            isOpen={isSelectModalOpen}
            onClose={() => setIsSelectModalOpen(false)}
            onRequestSignature={handleRequestSignature}
          />
          <ModalSellado
            isOpen={isConfirmModalOpen}
            onClose={() => setIsConfirmModalOpen(false)}
            onBack={() => { }}
            onConfirm={() => {
              // Feedback inmediato
              setFirmado("sellado");
              setStep(2);
              showToast("Documento sellado exitosamente", "success");
              setIsConfirmModalOpen(false);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default RespuestaIA;
