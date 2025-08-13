import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

export const SkeletorDocIA = () => {
  return (
    // Contenedor principal con altura máxima y scroll
    <div className="flex flex-col flex-1 max-h-[70vh] overflow-y-auto">
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6">
        {/* Fecha (alineada a la derecha) */}
        <div className="flex justify-end mb-6">
          <Skeleton width={220} height={14} />
        </div>

        {/* Bloque destinatario */}
        <div className="mb-6">
          <Skeleton width={90} height={12} className="mb-2" />
          <Skeleton width={320} height={14} className="mb-1" />
          <Skeleton width={220} height={12} className="mb-1" />
          <Skeleton width={260} height={12} className="mb-1" />
          <Skeleton width={190} height={12} />
        </div>

        {/* Asunto */}
        <div className="mb-4">
          <Skeleton width={340} height={14} className="mb-2" />
          <Skeleton width={520} height={12} />
        </div>

        {/* Saludo */}
        <div className="mb-4">
          <Skeleton width={240} height={12} />
        </div>

        {/* Párrafos introductorios */}
        <div className="space-y-2 mb-6">
          <Skeleton height={10} />
          <Skeleton height={10} />
          <Skeleton width="92%" height={10} />
          <Skeleton width="88%" height={10} />
        </div>

        {/* Título centrado */}
        <div className="mb-4 text-center">
          <div className="flex justify-center">
            <Skeleton width={620} height={16} />
          </div>
          <div className="flex justify-center mt-2">
            <Skeleton width={620} height={2} />
          </div>
        </div>

        {/* Párrafo previo a cita */}
        <div className="space-y-2 mb-4">
          <Skeleton width="85%" height={10} />
          <Skeleton width="70%" height={10} />
        </div>

        {/* Bloque cita */}
        <div className="pl-4 border-l-4 border-gray-300 bg-gray-50 rounded-md py-3 px-4 mb-6">
          <div className="space-y-2">
            <Skeleton height={10} />
            <Skeleton width="95%" height={10} />
            <Skeleton width="90%" height={10} />
            <Skeleton width="85%" height={10} />
          </div>
        </div>

        {/* Más párrafos */}
        <div className="space-y-2 mb-6">
          <Skeleton width="92%" height={10} />
          <Skeleton width="88%" height={10} />
          <Skeleton width="80%" height={10} />
        </div>

        {/* Lista numerada */}
        <div className="mb-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-start gap-3 mb-2">
              <Skeleton width={18} height={18} className="rounded" />
              <div className="flex-1 space-y-2">
                <Skeleton height={10} />
                <Skeleton width="85%" height={10} />
              </div>
            </div>
          ))}
        </div>

        {/* Segundo título */}
        <div className="mb-4 text-center">
          <div className="flex justify-center">
            <Skeleton width={480} height={16} />
          </div>
          <div className="flex justify-center mt-2">
            <Skeleton width={480} height={2} />
          </div>
        </div>

        {/* Párrafos del caso */}
        <div className="space-y-2 mb-4">
          <Skeleton width="88%" height={10} />
          <Skeleton width="75%" height={10} />
        </div>

        {/* Lista caso */}
        <div className="mb-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-start gap-3 mb-3">
              <Skeleton width={18} height={18} className="rounded" />
              <div className="flex-1 space-y-2">
                <Skeleton height={10} />
                <Skeleton width="92%" height={10} />
                <Skeleton width="85%" height={10} />
              </div>
            </div>
          ))}
        </div>

        {/* Firma */}
        <div className="space-y-2 mb-8">
          <Skeleton width="90%" height={10} />
          <Skeleton width="82%" height={10} />
          <Skeleton width="70%" height={10} />
        </div>

        {/* Doble firma */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
          {[...Array(2)].map((_, i) => (
            <div key={i}>
              <Skeleton width={140} height={12} className="mb-2" />
              <div className="h-16 flex items-center justify-start">
                <Skeleton width={200} height={40} />
              </div>
              <Skeleton width={220} height={12} className="mt-2" />
              <Skeleton width={180} height={12} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
