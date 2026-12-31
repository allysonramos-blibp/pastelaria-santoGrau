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
      <div
        className={`relative w-full h-full overflow-hidden rounded-lg bg-[#F8FAFC] flex items-center justify-center ${
          compact ? 'p-1.5' : 'p-2'
        } ${className}`}
      >
        <img
          src={finalImage}
          alt={finalTitle}
          className="w-full h-full object-contain rounded-md"
          loading="lazy"
        />
      </div>
    );
  }

  const renderArtwork = () => {
    switch (finalVariant) {
      case 'circo':
        return (
          <div className={`relative w-full h-full bg-gradient-to-b from-red-500 via-red-400 to-amber-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            {!compact && (
              <div className="absolute top-0 inset-x-0 flex">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className={`flex-1 h-4 rounded-b-full ${i % 2 === 0 ? 'bg-red-700' : 'bg-amber-300'}`}
                  />
                ))}
              </div>
            )}
            <div className={`flex items-center gap-0.5 text-amber-300 ${compact ? 'mb-1' : 'mb-1 mt-2'}`}>
              <Star className={compact ? 'w-2.5 h-2.5 fill-amber-300' : 'w-3.5 h-3.5 fill-amber-300'} />
              <Star className={compact ? 'w-3 h-3 fill-yellow-200' : 'w-4 h-4 fill-yellow-200'} />
              <Star className={compact ? 'w-2.5 h-2.5 fill-amber-300' : 'w-3.5 h-3.5 fill-amber-300'} />
            </div>
            <div className={`bg-white/95 text-center shadow-sm border border-amber-300 ${compact ? 'rounded-lg px-1.5 py-1' : 'rounded-xl px-3 py-2 border-2'}`}>
              <div className={`font-display font-bold text-red-600 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                FORMATURA
              </div>
              <div className={`font-display font-extrabold text-purple-700 tracking-wider leading-none ${compact ? 'text-xs' : 'text-xl sm:text-2xl'}`}>
                ABC
              </div>
            </div>
            {!compact && (
              <div className="mt-2 bg-red-700 text-amber-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Tema Circo
              </div>
            )}
          </div>
        );

      case 'formatura':
        return (
          <div className={`relative w-full h-full bg-gradient-to-b from-indigo-950 via-blue-800 to-sky-500 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            {!compact && (
              <>
                <Moon className="absolute top-3 left-3 w-7 h-7 text-yellow-200 fill-yellow-200" />
                <Star className="absolute top-4 right-4 w-4 h-4 text-yellow-300 fill-yellow-300" />
                <Star className="absolute bottom-5 left-5 w-3 h-3 text-yellow-200 fill-yellow-200" />
              </>
            )}
            <div className={`bg-yellow-300/20 border border-yellow-300 flex items-center justify-center shadow-inner ${compact ? 'w-7 h-7 rounded-lg mb-1' : 'w-12 h-12 rounded-2xl border-2 mb-2'}`}>
              <GraduationCap className={compact ? 'w-4 h-4 text-yellow-200' : 'w-7 h-7 text-yellow-200'} />
            </div>
            <div className={`bg-white/95 text-center shadow-sm max-w-full ${compact ? 'rounded-lg px-1.5 py-0.5' : 'rounded-xl px-3 py-1.5'}`}>
              <div className={`font-display font-bold text-indigo-900 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                Noite Estrelada
              </div>
              {!compact && (
                <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wide">
                  Cenário Formatura
                </div>
              )}
            </div>
          </div>
        );

      case 'alimentacao':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-emerald-100 via-lime-50 to-amber-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`flex items-center ${compact ? 'gap-1 mb-1' : 'gap-2 mb-2'}`}>
              <div className={`rounded-full bg-red-500 flex items-center justify-center shadow-sm border border-white ${compact ? 'w-5 h-5' : 'w-9 h-9 border-2'}`}>
                <Apple className={compact ? 'w-3 h-3 text-white' : 'w-5 h-5 text-white'} />
              </div>
              <div className={`rounded-full bg-orange-500 flex items-center justify-center shadow-sm border border-white ${compact ? 'w-5 h-5' : 'w-9 h-9 border-2'}`}>
                <Carrot className={compact ? 'w-3 h-3 text-white' : 'w-5 h-5 text-white'} />
              </div>
              <div className={`rounded-full bg-emerald-500 flex items-center justify-center shadow-sm border border-white ${compact ? 'w-5 h-5' : 'w-9 h-9 border-2'}`}>
                <Heart className={compact ? 'w-3 h-3 text-white fill-white' : 'w-5 h-5 text-white fill-white'} />
              </div>
            </div>
            <div className={`bg-white text-center shadow-sm border border-emerald-400 max-w-full ${compact ? 'rounded-lg px-1.5 py-0.5' : 'rounded-xl px-3 py-2 border-2'}`}>
              <div className={`font-display font-bold text-emerald-700 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                Alimentação
              </div>
              <div className={`font-display font-extrabold text-orange-500 leading-tight ${compact ? 'text-[8px]' : 'text-sm sm:text-base'}`}>
                Saudável 2
              </div>
            </div>
            {!compact && (
              <div className="mt-2 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                Painel + Jogos
              </div>
            )}
          </div>
        );

      case 'roleta':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-purple-100 via-pink-50 to-yellow-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`relative rounded-full border-purple-700 bg-white shadow-sm flex items-center justify-center overflow-hidden ${compact ? 'w-10 h-10 border-2 mb-1' : 'w-20 h-20 border-4 mb-1.5'}`}>
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                <div className={`bg-pink-300/80 flex items-center justify-center font-display font-bold text-purple-900 ${compact ? 'text-[7px]' : 'text-xs'}`}>BA</div>
                <div className={`bg-yellow-300/80 flex items-center justify-center font-display font-bold text-purple-900 ${compact ? 'text-[7px]' : 'text-xs'}`}>BE</div>
                <div className={`bg-teal-300/80 flex items-center justify-center font-display font-bold text-purple-900 ${compact ? 'text-[7px]' : 'text-xs'}`}>BI</div>
                <div className={`bg-purple-300/80 flex items-center justify-center font-display font-bold text-purple-900 ${compact ? 'text-[7px]' : 'text-xs'}`}>BO</div>
              </div>
              <div className={`relative z-10 rounded-full bg-purple-700 border border-white shadow ${compact ? 'w-2.5 h-2.5' : 'w-5 h-5 border-2'}`} />
            </div>
            <div className={`bg-purple-700 text-yellow-300 font-display font-bold rounded-md shadow-xs text-center leading-tight ${compact ? 'text-[7px] px-1.5 py-0.5' : 'text-[11px] sm:text-xs px-3 py-1 rounded-full'}`}>
              Roleta Silábica
            </div>
          </div>
        );

      case 'voz':
        return (
          <div className={`relative w-full h-full bg-gradient-to-b from-teal-50 to-cyan-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`bg-white rounded-lg shadow-sm border border-teal-400 w-full ${compact ? 'p-1' : 'p-2 border-2 w-4/5 max-w-[140px] rounded-xl'}`}>
              <div className={`flex items-center justify-center gap-1 ${compact ? 'mb-1' : 'mb-1.5'}`}>
                <Volume2 className={compact ? 'w-2.5 h-2.5 text-teal-600' : 'w-3.5 h-3.5 text-teal-600'} />
                <span className={`font-display font-bold text-teal-800 uppercase ${compact ? 'text-[7px]' : 'text-[10px]'}`}>Níveis de Voz</span>
              </div>
              <div className={compact ? 'space-y-0.5' : 'space-y-1'}>
                {['bg-red-500', 'bg-orange-400', 'bg-yellow-400', 'bg-emerald-400', 'bg-sky-400'].map((c, idx) => (
                  <div key={c} className="flex items-center gap-1">
                    <span className={`rounded font-bold text-white flex items-center justify-center ${c} ${compact ? 'w-2.5 h-2 text-[6px]' : 'w-4 h-3.5 text-[9px]'}`}>
                      {5 - idx}
                    </span>
                    <div className={`flex-1 rounded-full ${c} opacity-75 ${compact ? 'h-1' : 'h-2'}`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'emocoes':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-amber-100 via-orange-50 to-pink-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`bg-white border-amber-400 shadow-sm rotate-6 flex items-center justify-center ${compact ? 'w-8 h-8 rounded-lg border-2 mb-1' : 'w-16 h-16 rounded-2xl border-4 mb-2'}`}>
              <Smile className={compact ? 'w-5 h-5 text-amber-500' : 'w-9 h-9 text-amber-500'} />
            </div>
            <div className={`bg-amber-500 text-white font-display font-bold text-center leading-tight shadow-xs ${compact ? 'text-[7px] px-1.5 py-0.5 rounded-md' : 'text-xs px-3 py-1 rounded-full'}`}>
              Dado Emoções
            </div>
            {!compact && <div className="mt-1.5 text-[10px] font-bold text-amber-800">Inclusão & TEA</div>}
          </div>
        );

      case 'pescaria':
        return (
          <div className={`relative w-full h-full bg-gradient-to-b from-sky-200 via-sky-400 to-blue-600 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`flex items-center gap-1.5 ${compact ? 'mb-1' : 'mb-2'}`}>
              <Fish className={`${compact ? 'w-5 h-5' : 'w-8 h-8'} text-yellow-300 fill-yellow-300 -rotate-12 drop-shadow`} />
              <Fish className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} text-pink-300 fill-pink-300 rotate-12 drop-shadow`} />
            </div>
            <div className={`bg-white/95 text-center shadow-sm border border-yellow-300 max-w-full ${compact ? 'rounded-lg px-1.5 py-0.5' : 'rounded-xl px-3 py-1.5 border-2'}`}>
              <div className={`font-display font-bold text-blue-800 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                Pescaria do Saber
              </div>
              {!compact && <div className="text-[10px] font-bold text-sky-600">Alfabeto & Números</div>}
            </div>
          </div>
        );

      case 'espaco':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-purple-950 via-violet-800 to-fuchsia-600 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            {!compact && (
              <>
                <Star className="absolute top-3 right-3 w-4 h-4 text-yellow-300 fill-yellow-300" />
                <Star className="absolute bottom-4 left-4 w-3 h-3 text-yellow-200 fill-yellow-200" />
              </>
            )}
            <div className={`rounded-full bg-white/15 border border-yellow-300 flex items-center justify-center ${compact ? 'w-7 h-7 mb-1' : 'w-14 h-14 border-2 mb-2'}`}>
              <Rocket className={compact ? 'w-4 h-4 text-yellow-300' : 'w-8 h-8 text-yellow-300'} />
            </div>
            <div className={`bg-white/95 text-center shadow-sm max-w-full ${compact ? 'rounded-lg px-1.5 py-0.5' : 'rounded-xl px-3 py-1.5'}`}>
              <div className={`font-display font-bold text-purple-900 leading-tight ${compact ? 'text-[8px]' : 'text-xs'}`}>
                Viajando Espaço
              </div>
              {!compact && <div className="text-[10px] font-bold text-fuchsia-600">Decoração de Sala</div>}
            </div>
          </div>
        );

      case 'combo':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600 flex flex-col items-center justify-center overflow-hidden text-white ${compact ? 'p-1.5' : 'p-3'}`}>
            {!compact && (
              <div className="bg-yellow-300 text-purple-900 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase mb-2 shadow">
                +18 Recursos
              </div>
            )}
            <div className={`bg-white/20 border border-white/60 flex items-center justify-center ${compact ? 'w-7 h-7 rounded-lg mb-1' : 'w-12 h-12 rounded-2xl border-2 mb-1.5'}`}>
              <Layers className={compact ? 'w-4 h-4 text-white' : 'w-7 h-7 text-white'} />
            </div>
            <div className={`font-display font-extrabold text-center leading-tight drop-shadow ${compact ? 'text-[8px]' : 'text-sm sm:text-base'}`}>
              Super Combo
            </div>
          </div>
        );

      case 'planejamento':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-purple-100 via-white to-teal-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            {!compact && (
              <div className="absolute top-0 inset-x-0 flex h-2.5">
                <div className="flex-1 bg-purple-400" />
                <div className="flex-1 bg-pink-400" />
                <div className="flex-1 bg-yellow-400" />
                <div className="flex-1 bg-teal-400" />
              </div>
            )}
            <div className={`bg-purple-600 text-white flex items-center justify-center shadow-sm ${compact ? 'w-7 h-7 rounded-lg mb-1' : 'w-12 h-12 rounded-2xl mb-2'}`}>
              <CalendarDays className={compact ? 'w-4 h-4' : 'w-6 h-6'} />
            </div>
            <div className="text-center">
              <div className={`font-display font-bold text-purple-800 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                Planejamento
              </div>
              {!compact && <div className="text-[10px] font-bold text-teal-700 mt-0.5">BNCC + Editável + PDI</div>}
            </div>
            {!compact && (
              <div className="mt-1.5 flex items-center gap-1 text-[9px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                <CheckCircle2 className="w-3 h-3 text-teal-600" />
                Séries Iniciais
              </div>
            )}
          </div>
        );

      case 'oracao':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-amber-100 via-yellow-50 to-purple-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`rounded-full bg-amber-400/25 border border-amber-400 flex items-center justify-center ${compact ? 'w-7 h-7 mb-1' : 'w-12 h-12 border-2 mb-2'}`}>
              <Sparkles className={compact ? 'w-3.5 h-3.5 text-amber-600' : 'w-6 h-6 text-amber-600'} />
            </div>
            <div className={`bg-white/95 text-center shadow-xs border border-amber-300 max-w-full ${compact ? 'rounded-lg px-1.5 py-0.5' : 'rounded-xl px-3 py-1.5 border-2'}`}>
              <div className={`font-display font-bold text-amber-700 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                Oração & Motivação
              </div>
              {!compact && <div className="text-[10px] font-bold text-purple-600">20 Cartões Diários</div>}
            </div>
          </div>
        );

      case 'humor':
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-teal-100 via-emerald-50 to-yellow-100 flex flex-col items-center justify-center overflow-hidden ${compact ? 'p-1.5' : 'p-3'}`}>
            <div className={`rounded-full bg-teal-500 text-white flex items-center justify-center shadow-xs ${compact ? 'w-7 h-7 mb-1' : 'w-12 h-12 mb-2'}`}>
              <Coffee className={compact ? 'w-3.5 h-3.5' : 'w-6 h-6'} />
            </div>
            <div className={`bg-white/95 text-center shadow-xs border border-teal-300 max-w-full ${compact ? 'rounded-lg px-1.5 py-0.5' : 'rounded-xl px-3 py-1.5 border-2'}`}>
              <div className={`font-display font-bold text-teal-800 leading-tight ${compact ? 'text-[8px]' : 'text-xs sm:text-sm'}`}>
                Humor Pedagógico
              </div>
              {!compact && <div className="text-[10px] font-bold text-emerald-600">Plaquinhas & Café</div>}
            </div>
          </div>
        );

      default:
        return (
          <div className={`relative w-full h-full bg-gradient-to-br from-purple-100 to-slate-100 flex flex-col items-center justify-center ${compact ? 'p-1.5' : 'p-3'}`}>
            <BookOpen className={compact ? 'w-5 h-5 text-[#6D28D9] mb-1' : 'w-8 h-8 text-[#6D28D9] mb-2'} />
            <div className={`font-display font-bold text-[#0F172A] text-center leading-tight line-clamp-2 ${compact ? 'text-[8px]' : 'text-xs'}`}>
              {finalTitle}
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-lg bg-[#F8FAFC] ${
        compact ? 'p-1' : ''
      } ${className}`}
    >
      <div className="w-full h-full overflow-hidden rounded-md">
        {renderArtwork()}
      </div>
    </div>
  );
};

export { Award, Compass };
