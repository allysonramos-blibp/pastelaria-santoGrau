import React from 'react';
import {
  Apple,
  Award,
  BookOpen,
  CalendarDays,
  Carrot,
  CheckCircle2,
  Coffee,
  Compass,
  FileText,
  Fish,
  GraduationCap,
  Heart,
  Layers,
  Moon,
  Rocket,
  Smile,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import { CoverVariant, Product } from '../types';

interface ProductCoverVisualProps {
  product?: Pick<Product, 'name' | 'coverVariant' | 'themeColor' | 'imageUrl' | 'isFree' | 'pagesCount'>;
  variant?: CoverVariant;
  title?: string;
  imageUrl?: string;
  compact?: boolean;
  className?: string;
}

export const ProductCoverVisual: React.FC<ProductCoverVisualProps> = ({
  product,
  variant,
  title,
  imageUrl,
  compact = false,
  className = '',
}) => {
  const finalImage = imageUrl || product?.imageUrl;
  const finalVariant: CoverVariant = variant || product?.coverVariant || 'roleta';
  const finalTitle = title || product?.name || 'Recurso Um Minuto';

  if (finalImage) {
    return (
      <div className={`relative w-full h-full overflow-hidden rounded-xl border border-purple-100 bg-[#faf7f2] ${className}`}>
        <img
          src={finalImage}
          alt={finalTitle}
          className="w-full h-full object-contain p-1"
          loading="lazy"
        />
        {product?.isFree && !compact && (
          <span className="absolute top-2 left-2 bg-emerald-500 text-white text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full shadow">
            Grátis
          </span>
        )}
        {!compact && product?.pagesCount ? (
          <span className="absolute bottom-2 right-2 bg-white/95 text-purple-900 text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-sm flex items-center gap-0.5 border border-purple-100">
            <FileText className="w-2.5 h-2.5 text-purple-600" />
            {product.pagesCount}p
          </span>
        ) : null}
      </div>
    );
  }

  const renderArtwork = () => {
    switch (finalVariant) {
      case 'circo':
        return (
          <div className="relative w-full h-full bg-gradient-to-b from-red-500 via-red-400 to-amber-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="absolute top-0 inset-x-0 flex">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 h-4 rounded-b-full ${i % 2 === 0 ? 'bg-red-700' : 'bg-amber-300'}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1 text-amber-300 mb-1 mt-2">
              <Star className="w-3.5 h-3.5 fill-amber-300" />
              <Star className="w-4 h-4 fill-yellow-200" />
              <Star className="w-3.5 h-3.5 fill-amber-300" />
            </div>
            <div className="bg-white/95 rounded-2xl px-3 py-2 text-center shadow-md border-2 border-amber-300">
              <div className="font-display font-bold text-red-600 text-xs sm:text-sm leading-tight">
                FORMATURA
              </div>
              <div className="font-display font-extrabold text-purple-700 text-xl sm:text-2xl tracking-wider leading-none">
                ABC
              </div>
            </div>
            <div className="mt-2 bg-red-700 text-amber-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Tema Circo
            </div>
          </div>
        );

      case 'formatura':
        return (
          <div className="relative w-full h-full bg-gradient-to-b from-indigo-950 via-blue-800 to-sky-500 flex flex-col items-center justify-center p-3 overflow-hidden">
            <Moon className="absolute top-3 left-3 w-7 h-7 text-yellow-200 fill-yellow-200" />
            <Star className="absolute top-4 right-4 w-4 h-4 text-yellow-300 fill-yellow-300" />
            <Star className="absolute bottom-5 left-5 w-3 h-3 text-yellow-200 fill-yellow-200" />
            <div className="w-12 h-12 rounded-2xl bg-yellow-300/20 border-2 border-yellow-300 flex items-center justify-center mb-2 shadow-inner">
              <GraduationCap className="w-7 h-7 text-yellow-200" />
            </div>
            <div className="bg-white/95 rounded-2xl px-3 py-1.5 text-center shadow-md">
              <div className="font-display font-bold text-indigo-900 text-xs sm:text-sm leading-tight">
                Noite Estrelada
              </div>
              <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wide">
                Cenário Formatura
              </div>
            </div>
          </div>
        );

      case 'alimentacao':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-emerald-100 via-lime-50 to-amber-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-9 h-9 rounded-full bg-red-500 flex items-center justify-center shadow-md border-2 border-white">
                <Apple className="w-5 h-5 text-white" />
              </div>
              <div className="w-9 h-9 rounded-full bg-orange-500 flex items-center justify-center shadow-md border-2 border-white">
                <Carrot className="w-5 h-5 text-white" />
              </div>
              <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center shadow-md border-2 border-white">
                <Heart className="w-5 h-5 text-white fill-white" />
              </div>
            </div>
            <div className="bg-white rounded-2xl px-3 py-2 text-center shadow-md border-2 border-emerald-400">
              <div className="font-display font-bold text-emerald-700 text-xs sm:text-sm leading-tight">
                Alimentação
              </div>
              <div className="font-display font-extrabold text-orange-500 text-sm sm:text-base leading-tight">
                Saudável 2
              </div>
            </div>
            <div className="mt-2 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
              Painel + Jogos
            </div>
          </div>
        );

      case 'roleta':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-purple-100 via-pink-50 to-yellow-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="relative w-20 h-20 rounded-full border-4 border-purple-700 bg-white shadow-md flex items-center justify-center mb-1.5 overflow-hidden">
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                <div className="bg-pink-300/80 flex items-center justify-center font-display font-bold text-purple-900 text-xs">BA</div>
                <div className="bg-yellow-300/80 flex items-center justify-center font-display font-bold text-purple-900 text-xs">BE</div>
                <div className="bg-teal-300/80 flex items-center justify-center font-display font-bold text-purple-900 text-xs">BI</div>
                <div className="bg-purple-300/80 flex items-center justify-center font-display font-bold text-purple-900 text-xs">BO</div>
              </div>
              <div className="relative z-10 w-5 h-5 rounded-full bg-purple-700 border-2 border-white shadow" />
            </div>
            <div className="bg-purple-700 text-yellow-300 font-display font-bold text-[11px] sm:text-xs px-3 py-1 rounded-full shadow">
              Roleta Silábica
            </div>
          </div>
        );

      case 'voz':
        return (
          <div className="relative w-full h-full bg-gradient-to-b from-teal-50 to-cyan-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="bg-white rounded-xl p-2 shadow-md border-2 border-teal-400 w-4/5 max-w-[140px]">
              <div className="flex items-center justify-center gap-1 mb-1.5">
                <Volume2 className="w-3.5 h-3.5 text-teal-600" />
                <span className="font-display font-bold text-[10px] text-teal-800 uppercase">Níveis de Voz</span>
              </div>
              <div className="space-y-1">
                {['bg-red-500', 'bg-orange-400', 'bg-yellow-400', 'bg-emerald-400', 'bg-sky-400'].map((c, idx) => (
                  <div key={c} className="flex items-center gap-1.5">
                    <span className={`w-4 h-3.5 rounded text-[9px] font-bold text-white flex items-center justify-center ${c}`}>
                      {5 - idx}
                    </span>
                    <div className={`h-2 flex-1 rounded-full ${c} opacity-75`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'emocoes':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-amber-100 via-orange-50 to-pink-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="w-16 h-16 rounded-2xl bg-white border-4 border-amber-400 shadow-lg rotate-6 flex items-center justify-center mb-2">
              <Smile className="w-9 h-9 text-amber-500" />
            </div>
            <div className="bg-amber-500 text-white font-display font-bold text-xs px-3 py-1 rounded-full shadow">
              Dado das Emoções
            </div>
            <div className="mt-1.5 text-[10px] font-bold text-amber-800">Inclusão & TEA</div>
          </div>
        );

      case 'pescaria':
        return (
          <div className="relative w-full h-full bg-gradient-to-b from-sky-200 via-sky-400 to-blue-600 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="flex items-center gap-2 mb-2">
              <Fish className="w-8 h-8 text-yellow-300 fill-yellow-300 -rotate-12 drop-shadow" />
              <Fish className="w-6 h-6 text-pink-300 fill-pink-300 rotate-12 drop-shadow" />
            </div>
            <div className="bg-white/95 rounded-2xl px-3 py-1.5 text-center shadow-md border-2 border-yellow-300">
              <div className="font-display font-bold text-blue-800 text-xs sm:text-sm leading-tight">
                Pescaria do Saber
              </div>
              <div className="text-[10px] font-bold text-sky-600">Alfabeto & Números</div>
            </div>
          </div>
        );

      case 'espaco':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-purple-950 via-violet-800 to-fuchsia-600 flex flex-col items-center justify-center p-3 overflow-hidden">
            <Star className="absolute top-3 right-3 w-4 h-4 text-yellow-300 fill-yellow-300" />
            <Star className="absolute bottom-4 left-4 w-3 h-3 text-yellow-200 fill-yellow-200" />
            <div className="w-14 h-14 rounded-full bg-white/15 border-2 border-yellow-300 flex items-center justify-center mb-2">
              <Rocket className="w-8 h-8 text-yellow-300" />
            </div>
            <div className="bg-white/95 rounded-2xl px-3 py-1.5 text-center shadow-md">
              <div className="font-display font-bold text-purple-900 text-xs leading-tight">
                Viajando pelo Espaço
              </div>
              <div className="text-[10px] font-bold text-fuchsia-600">Decoração de Sala</div>
            </div>
          </div>
        );

      case 'combo':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600 flex flex-col items-center justify-center p-3 overflow-hidden text-white">
            <div className="bg-yellow-300 text-purple-900 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase mb-2 shadow">
              +18 Recursos
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 border-2 border-white/60 flex items-center justify-center mb-1.5">
              <Layers className="w-7 h-7 text-white" />
            </div>
            <div className="font-display font-extrabold text-sm sm:text-base text-center leading-tight drop-shadow">
              Super Combo Alfabetização
            </div>
          </div>
        );

      case 'planejamento':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-purple-100 via-white to-teal-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="absolute top-0 inset-x-0 flex h-2.5">
              <div className="flex-1 bg-purple-400" />
              <div className="flex-1 bg-pink-400" />
              <div className="flex-1 bg-yellow-400" />
              <div className="flex-1 bg-teal-400" />
            </div>
            <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center mb-2 shadow-md">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div className="text-center">
              <div className="font-display font-bold text-purple-800 text-xs sm:text-sm leading-tight">
                Planejamento Anual
              </div>
              <div className="text-[10px] font-bold text-teal-700 mt-0.5">BNCC + Editável + PDI</div>
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-[9px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
              <CheckCircle2 className="w-3 h-3 text-teal-600" />
              Séries Iniciais
            </div>
          </div>
        );

      case 'oracao':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-amber-100 via-yellow-50 to-purple-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="w-12 h-12 rounded-full bg-amber-400/25 border-2 border-amber-400 flex items-center justify-center mb-2">
              <Sparkles className="w-6 h-6 text-amber-600" />
            </div>
            <div className="bg-white/95 rounded-2xl px-3 py-1.5 text-center shadow-sm border-2 border-amber-300">
              <div className="font-display font-bold text-amber-700 text-xs sm:text-sm leading-tight">
                Oração & Motivação
              </div>
              <div className="text-[10px] font-bold text-purple-600">20 Cartões Diários</div>
            </div>
          </div>
        );

      case 'humor':
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-teal-100 via-emerald-50 to-yellow-100 flex flex-col items-center justify-center p-3 overflow-hidden">
            <div className="w-12 h-12 rounded-full bg-teal-500 text-white flex items-center justify-center mb-2 shadow-md">
              <Coffee className="w-6 h-6" />
            </div>
            <div className="bg-white/95 rounded-2xl px-3 py-1.5 text-center shadow-sm border-2 border-teal-300">
              <div className="font-display font-bold text-teal-800 text-xs sm:text-sm leading-tight">
                Humor Pedagógico
              </div>
              <div className="text-[10px] font-bold text-emerald-600">Plaquinhas & Café</div>
            </div>
          </div>
        );

      default:
        return (
          <div className="relative w-full h-full bg-gradient-to-br from-purple-100 to-pink-100 flex flex-col items-center justify-center p-3">
            <BookOpen className="w-8 h-8 text-purple-600 mb-2" />
            <div className="font-display font-bold text-purple-900 text-xs text-center">{finalTitle}</div>
          </div>
        );
    }
  };

  return (
    <div className={`relative w-full h-full overflow-hidden rounded-xl border border-purple-100 bg-white ${className}`}>
      {renderArtwork()}
      {product?.isFree && !compact && (
        <span className="absolute top-2 left-2 bg-emerald-500 text-white text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full shadow-sm">
          Grátis
        </span>
      )}
      {!compact && product?.pagesCount ? (
        <span className="absolute bottom-2 right-2 bg-white/90 text-purple-900 text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-sm flex items-center gap-0.5">
          <FileText className="w-2.5 h-2.5 text-purple-600" />
          {product.pagesCount}p
        </span>
      ) : null}
    </div>
  );
};

export { Award, Compass };
