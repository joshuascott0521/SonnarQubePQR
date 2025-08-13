import { useEffect, useRef, useState } from 'react';
import { Plus, Upload, X } from 'lucide-react';
import type { Templates, Dependencia, ParametersProps, TipoPqr } from '../../../interfaces/pqrInterfaces';
import { DependenciaServices, TemplatesServices, TipoPqrServices } from '../../../services/pqrServices';
import { FloatingSelect } from '../../../components/shared/FloatingSelect';
import { FloatingLabel } from '../../../components/shared/FloatingLabel';
import { EliminarEmojis } from '../../../utils/EliminarEmojis';
import { showToast } from '../../../utils/toastUtils';
import { useNavigate, useParams } from 'react-router-dom';



const TemplateForm = ({ Editing }: ParametersProps) => {
  const { code } = useParams();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newTag, setNewTag] = useState('');
  const [dependencia, setDependencia] = useState<Dependencia[]>([]);
  const [tipoPQR, setTipoPQR] = useState<TipoPqr[]>([]);
  const [formData, setFormData] = useState<Templates>({
    Id: '',
    TipoPQRId: '',
    NombreTipoPQR: null,
    PalabrasClave: [],
    TipoPlantilla: '',
    NormatividadTxtFile: null,
    Observaciones: '',
    DependenciaId: null,
    NombreDependencia: null,
    HtmlFile: null,
    PlantillaRespuestaHTML: null,
  });
  const navigate = useNavigate();
  const userChangedTipo = useRef(false);


  const addTag = () => {
    const trimmedTag = newTag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };


  useEffect(() => {
    const fetchAllData = async () => {
      try {
        // Paso 1: Cargar dependencias y tipos PQR
        const [resDependencias, resTipoPQR] = await Promise.all([
          DependenciaServices.getAll(),
          TipoPqrServices.getAll()
        ]);

        if (!resDependencias.success) throw new Error(resDependencias.error);
        if (!resTipoPQR.success) throw new Error(resTipoPQR.error);

        setDependencia(resDependencias.data);
        setTipoPQR(resTipoPQR.data);

        // Paso 2: Si edición, traer la plantilla
        if (Editing && code) {
          const response = await TemplatesServices.getByCode(code);
          if (!response.success) throw new Error(response.error);

          const plantilla = response.data;

          // ✅ Mapea los tags ANTES de setFormData
          if (Array.isArray(plantilla.PalabrasClave) && plantilla.PalabrasClave.length > 0) {
            setTags([...plantilla.PalabrasClave]);
          } else {
            console.warn("No llegaron palabras claves desde el backend");
          }

          const tipo = resTipoPQR.data.find(tp => tp.nombre === plantilla.NombreTipoPQR);
          const dependenciaObj = resDependencias.data.find(dep => dep.nombre === plantilla.NombreDependencia);

          setFormData({
            ...plantilla,
            TipoPQRId: tipo?.id ?? '',
            DependenciaId: dependenciaObj?.id ?? null
          });

          const html =
            plantilla.TipoPlantilla === '2'
              ? (plantilla.NormatividadHTML || "")
              : (plantilla.PlantillaRespuestaHTML || "");
          setPreviewHtml(toPreviewHtml(html));

        }



      } catch (err) {
        console.error("Error al cargar datos iniciales:", err);
      }
    };

    fetchAllData();
  }, [code, Editing]);

  useEffect(() => {
    if (!userChangedTipo.current) return; // <-- no resetees en la carga inicial
    setSelectedFile(null);
    setPreviewHtml("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [formData.TipoPlantilla]);




  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const isHtmlType = formData.TipoPlantilla !== '2';
    const valid = isHtmlType ? file.name.toLowerCase().endsWith(".html") : file.name.toLowerCase().endsWith(".txt");

    if (!valid) {
      showToast(isHtmlType ? "Selecciona un archivo .html" : "Selecciona un archivo .txt", "error");
      return;
    }

    setSelectedFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = String(e.target?.result ?? "");
      setPreviewHtml(isHtmlType ? content : textToHtml(content));
    };
    reader.readAsText(file, "utf-8")
  };

  const handleCancel = () => {
    navigate("/dashboard/admin/parametros/templates");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Validaciones mínimas de front
      if (!formData.TipoPQRId) {
        showToast("Seleccione el Tipo PQR", "error");
        return;
      }
      if (!formData.Observaciones?.trim()) {
        showToast("Ingrese las observaciones", "error");
        return;
      }

      // Arma un SOLO FormData con todo
      const payload = new FormData();

      // Campos comunes
      if (Editing) payload.append("Id", formData.Id || (code ?? ""));
      payload.append("TipoPQRId", formData.TipoPQRId);
      tags.forEach((t) => payload.append("PalabrasClave", t));
      if (selectedFile) {
        const fileField =
          formData.TipoPlantilla === "2" ? "NormatividadTxtFile" : "HtmlFile";
        payload.append(fileField, selectedFile);
      }
      payload.append("TipoPlantilla", formData.TipoPlantilla.trim());
      payload.append("Observaciones", formData.Observaciones.trim());

      if (formData.DependenciaId !== null) {
        payload.append("DependenciaId", formData.DependenciaId.toString());
      }

      // Palabras clave (repetido)


      // Archivo (usa el nombre correcto según TipoPlantilla)


      // 🔍 LOG: inspeccionar lo que realmente sale
      console.log("=== Payload enviado ===");
      for (const [k, v] of payload.entries()) {
        if (v instanceof File) {
          console.log(`${k}: File{name=${v.name}, type=${v.type}, size=${v.size}}`);
        } else {
          console.log(`${k}:`, v);
        }
      }

      let response;
      if (Editing) {
        response = await TemplatesServices.updateTemplate(payload);
      } else {
        response = await TemplatesServices.createTemplate(payload);
        // ⚠️ Asegúrate de que createTemplate acepte UN solo FormData (multipart)
      }

      if (!response.success) throw new Error(response.error);

      showToast(
        Editing ? "Parámetro Actualizado Correctamente" : "Parámetro Creado Correctamente",
        "success"
      );
      navigate("/dashboard/admin/parametros/templates");
    } catch (error: any) {
      console.error("Error en formulario de parámetro:", error);
      showToast("Error al guardar el parámetro", "error");
    }
  };


  // --- Helpers preview ---
  const isLikelyHTML = (s: string) =>
    /<\s*(html|body|p|div|span|h\d|table|ul|ol|li|br|strong|em|section|article)\b/i.test(s);

  const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const textToHtml = (s: string) => {
    const safe = escapeHtml(s)
      .replace(/\t/g, "&emsp;&emsp;")
      .replace(/\r?\n/g, "<br/>");
    return `<pre style="white-space:normal; font-family:ui-monospace,monospace;">${safe}</pre>`;
  };

  const toPreviewHtml = (raw: string) => {
    if (!raw) return "";
    const s = raw.replace(/^\uFEFF/, "").trim();
    return isLikelyHTML(s) ? s : textToHtml(s);
  };



  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <form onSubmit={handleSubmit}>
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center">
                  <Plus className="w-5 h-5 text-white" />
                </div>
                <div className="flex font-bold text-[33px]">
                  {Editing ? <p>Editar Plantilla</p> : <p>Crear Plantilla</p>}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 p-6">
              {/* Formulario */}
              <div className="space-y-6">
                {/* Dependencia */}
                <FloatingSelect
                  label="Dependencia"
                  value={formData.DependenciaId?.toString() || ""}
                  onChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      DependenciaId: value ? parseInt(value, 10) : null,
                    }))
                  }
                  options={dependencia.map((d) => ({
                    value: d.id.toString(),
                    label: d.nombre,
                  }))}
                  placeholder="Elige una opción"
                />


                {/* Tipo de PQR */}
                <FloatingSelect
                  label="Tipo PQR"
                  value={formData.TipoPQRId || ""}
                  onChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      TipoPQRId: value,
                    }))
                  }
                  options={tipoPQR.map((tc) => ({
                    value: tc.id,
                    label: tc.nombre,
                  }))}
                  placeholder="Elige una opción"
                />

                {/* Normatividad */}
                <FloatingSelect
                  label='Tipo de plantila'
                  options={[
                    { value: '1', label: 'Plantilla de Respuesta' },
                    { value: '2', label: 'Plantilla de Normatividad' }
                  ]}
                  value={formData.TipoPlantilla}
                  onChange={(e) => {
                    userChangedTipo.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      TipoPlantilla: e
                    }))
                  }}
                  placeholder='Elige una opción'
                  className='w-[50px]'
                />


                {/* Palabras claves */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Palabras claves (añada la palabra y presione Enter)*
                  </label>

                  <div className="flex flex-wrap gap-2 mb-3">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-green-500 text-white text-sm rounded-full"
                      >
                        {tag}
                        <button
                          onClick={() => removeTag(tag)}
                          className="ml-1 hover:bg-green-600 rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>

                  <FloatingLabel
                    id="palabrasClaves"
                    label="Agregar palabra clave"
                    value={newTag}
                    className={`w-full ${tags.length > 0 ? "" : "mb-3"}`}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                  />
                </div>

                {/* Observaciones */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Observaciones
                  </label>
                  <textarea
                    id="observaciones"
                    name="observaciones"
                    value={formData.Observaciones}
                    onChange={(e) => {
                      const sinEmojis = EliminarEmojis(e.target.value);
                      setFormData((prev) => ({
                        ...prev,
                        Observaciones: sinEmojis,
                      }));
                    }}
                    rows={4}
                    placeholder="Para que servirá la plantilla."
                    className="w-full border rounded-lg px-3 py-3 text-sm resize-none overflow-y-auto focus:outline-none focus:ring-2 border-gray-300 focus:ring-green-400 "
                  />
                </div>

                {/* Subir archivos */}
                <div>
                  <p className="text-gray-700 font-semibold">
                    {formData.TipoPlantilla === '1' ? "Plantilla HTML" : "Plantilla Normatividad"}
                  </p>

                  {/* Input de archivo oculto */}
                  <input
                    type="file"
                    accept={formData.TipoPlantilla === '2' ? ".txt" : ".html"}
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />


                  {/* Botón de subir */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center px-4 py-2 bg-green-600 text-white text-xs leading-4 font-bold text-center cursor-pointer select-none rounded-lg gap-3 shadow-md transition-all duration-500 ease-in-out hover:shadow-lg hover:shadow-green-200 active:opacity-85 active:shadow-none focus:outline-none focus:opacity-85 focus:shadow-none w-max"
                  >
                    <Upload className="w-4 h-4" />
                    Subir
                  </button>
                </div>
              </div>

              {/* Vista previa */}
              <div className="bg-gray-50 h-fit rounded-lg p-6 col-span-2">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  {formData.TipoPlantilla === '1' ? "Vista previa de la plantilla de respuesta" : "Vista previa de la plantilla de normatividad"}
                </h2>
                <iframe
                  ref={iframeRef}
                  title="Vista previa HTML"
                  className="w-full border rounded"
                  style={{
                    minHeight: "600px",
                    border: "none",
                    display: "block",
                  }}
                  srcDoc={`<style>
                  html, body {
                    margin: 0;
                    padding: 0;
                  }
                  a {
                    pointer-events: none !important;
                    cursor: default !important;
                    text-decoration: none !important;
                    color: inherit !important;
                  }
                </style>${previewHtml}`}
                />

              </div>
            </div>

            {/* Botones de acción */}
            <div className="flex items-center justify-end gap-3 p-6">
              <button
                className="px-6 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
                onClick={handleCancel}
                type='button'
              >
                Cancelar
              </button>
              <button
                className="px-6 py-2 text-white bg-green-500 rounded-lg hover:bg-green-600 transition-colors"
                type='submit'
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default TemplateForm;

