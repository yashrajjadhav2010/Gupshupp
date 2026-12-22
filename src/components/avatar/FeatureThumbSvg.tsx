import React from 'react';
import { shadeHexColor } from '../../services/avatarStickerService';
import type {
  AvatarAccessory,
  AvatarEyebrowStyle,
  AvatarEyeMakeup,
  AvatarEyeShape,
  AvatarEyewear,
  AvatarFaceDetail,
  AvatarFaceShape,
  AvatarFacialHair,
  AvatarHairStyle,
  AvatarMouthDefault,
  AvatarNoseStyle,
  AvatarOutfitStyle,
  AvatarPose,
  CustomAvatarConfig,
} from '../../types/avatar';

export type FeatureThumbCategory =
  | 'hair'
  | 'faceShape'
  | 'eye'
  | 'eyeMakeup'
  | 'eyebrow'
  | 'nose'
  | 'mouth'
  | 'facialHair'
  | 'faceDetail'
  | 'outfit'
  | 'eyewear'
  | 'accessory'
  | 'pose';

interface FeatureThumbSvgProps {
  category: FeatureThumbCategory;
  optionId: string;
  config: Required<CustomAvatarConfig>;
  size?: number;
}

/**
 * Renders isolated, clean Snapchat Bitmoji-style feature cards rather than clashing
 * miniature 2D full-face cartoons, so every selector tile reads cleanly at a glance.
 */
export function FeatureThumbSvg({
  category,
  optionId,
  config,
  size = 64,
}: FeatureThumbSvgProps) {
  const hairMain = config.hairColor || '#141418';
  const hairDark = shadeHexColor(hairMain, -28);
  const hairHi =
    config.hairHighlight && config.hairHighlight !== 'none'
      ? config.hairHighlight
      : shadeHexColor(hairMain, 34);
  const eyeCol = config.eyeColor || '#4b2c1d';
  const lipCol = config.lipColor || '#b96a64';
  const outfitCol = config.outfitColor || '#7c3aed';
  const outfitDark = shadeHexColor(outfitCol, -28);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className="select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* HAIR STYLES */}
      {category === 'hair' && (() => {
        const st = optionId as AvatarHairStyle;
        return (
          <g>
            {/* Neutral Frosted Mannequin Head */}
            <ellipse cx="40" cy="46" rx="18" ry="22" fill="#e2e8f0" opacity="0.28" stroke="#94a3b8" strokeOpacity="0.4" strokeWidth="1.5" />
            {(st === 'long' || st === 'bangs_long' || st === 'half_up') && (
              <path
                d={
                  st === 'half_up'
                    ? 'M18 38 C14 52 15 64 21 70 L59 70 C65 64 66 52 62 38 C60 20 20 20 18 38 Z'
                    : 'M18 38 C14 54 14 70 20 76 L60 76 C66 70 66 54 62 38 C60 20 20 20 18 38 Z'
                }
                fill={hairDark}
              />
            )}
            {(st === 'wavy' || st === 'wolf_cut' || st === 'shoulder_shag') && (
              <path
                d={
                  st === 'wolf_cut' || st === 'shoulder_shag'
                    ? 'M18 38 C13 50 11 60 15 68 L26 62 L54 62 L65 68 C69 60 67 50 62 38 C60 20 20 20 18 38 Z'
                    : 'M18 38 C12 52 18 64 16 74 L64 74 C62 64 68 52 62 38 C60 20 20 20 18 38 Z'
                }
                fill={hairDark}
              />
            )}
            {st === 'mullet' && (
              <path d="M21 38 L17 68 L28 65 L40 69 L52 65 L63 68 L59 38 Z" fill={hairDark} />
            )}
            {st === 'bob' && (
              <path d="M18 36 C15 48 16 58 22 62 L58 62 C64 58 65 48 62 36 C60 19 20 19 18 36 Z" fill={hairDark} />
            )}
            {st === 'ponytail' && (
              <path d="M53 28 C68 28 72 48 64 66 C57 62 56 46 50 38 Z" fill={hairDark} />
            )}
            {(st === 'braids' || st === 'french_braids' || st === 'dreads') && (
              <g fill={hairDark}>
                <rect x="13" y="38" width="7" height="34" rx="3.5" />
                <rect x="60" y="38" width="7" height="34" rx="3.5" />
                {(st === 'dreads' || st === 'french_braids') && (
                  <>
                    <rect x="18" y="42" width="5" height="28" rx="2.5" />
                    <rect x="57" y="42" width="5" height="28" rx="2.5" />
                  </>
                )}
              </g>
            )}
            {st === 'turban' ? (
              <g>
                <ellipse cx="40" cy="28" rx="22" ry="16" fill={outfitCol} />
                <path d="M20 30 Q40 20 60 32" stroke={outfitDark} strokeWidth="4" fill="none" />
                <circle cx="40" cy="22" r="3.5" fill="#fbbf24" />
              </g>
            ) : st === 'hijab' ? (
              <path d="M17 44 C17 20 63 20 63 44 L66 72 C52 76 28 76 14 72 Z" fill={outfitCol} opacity="0.92" />
            ) : st === 'mohawk' ? (
              <g>
                <path d="M22 36 C22 25 58 25 58 36 C50 30 30 30 22 36 Z" fill={hairDark} opacity="0.45" />
                <path d="M34 33 L35 11 L40 16 L45 11 L46 33 Z" fill={hairMain} />
              </g>
            ) : (
              <g>
                <path
                  d={
                    st === 'buzz'
                      ? 'M22 36 C22 22 58 22 58 36 C52 29 28 29 22 36 Z'
                      : st === 'afro'
                      ? 'M12 40 C8 20 22 8 40 8 C58 8 72 20 68 40 C56 30 24 30 12 40 Z'
                      : st === 'curly'
                      ? 'M18 38 C14 24 26 12 40 12 C54 12 66 24 62 38 C52 28 28 28 18 38 Z'
                      : st === 'pompadour' || st === 'messy_quiff' || st === 'undercut'
                      ? 'M21 38 C20 20 32 10 46 12 C58 14 60 28 58 38 C48 26 30 26 21 38 Z'
                      : st === 'bangs_long'
                      ? 'M19 38 C19 18 61 18 61 38 L56 34 L24 34 Z'
                      : 'M20 38 C20 18 60 18 60 38 C50 28 30 28 20 38 Z'
                  }
                  fill={hairMain}
                />
                {(st === 'spiky' || st === 'messy_quiff') && (
                  <path d="M22 32 L26 14 L35 26 L41 10 L48 26 L56 14 L58 32 Z" fill={hairMain} />
                )}
                {st === 'curtain' && (
                  <path d="M40 20 C33 28 26 42 20 46 M40 20 C47 28 54 42 60 46" stroke={hairMain} strokeWidth="6" strokeLinecap="round" fill="none" />
                )}
                {st === 'side_part' && (
                  <path d="M29 20 L26 30 M20 36 Q40 24 60 34" stroke={hairDark} strokeWidth="2.5" strokeLinecap="round" fill="none" />
                )}
                {st === 'pixie' && (
                  <path d="M22 36 Q38 25 56 34 L46 38 Z" fill={hairMain} />
                )}
                {(st === 'bun' || st === 'half_up') && (
                  <circle cx="40" cy="14" r={st === 'half_up' ? 8 : 9.5} fill={hairMain} />
                )}
                {st === 'twin_buns' && (
                  <g fill={hairMain}>
                    <circle cx="22" cy="18" r="8" />
                    <circle cx="58" cy="18" r="8" />
                  </g>
                )}
                {(st === 'fade' || st === 'low_fade' || st === 'undercut' || st === 'mullet') && (
                  <path d="M21 38 L21 30 Q40 23 59 30 L59 38 Z" fill={hairDark} opacity="0.58" />
                )}
                {config.hairHighlight !== 'none' && st !== 'buzz' && (
                  <path d="M32 22 Q40 16 49 23" stroke={hairHi} strokeWidth="3" strokeLinecap="round" fill="none" />
                )}
              </g>
            )}
          </g>
        );
      })()}

      {/* FACE SHAPES */}
      {category === 'faceShape' && (() => {
        const s = optionId as AvatarFaceShape;
        const d =
          s === 'round'
            ? 'M40 14 C56 14 63 28 63 43 C63 58 53 66 40 66 C27 66 17 58 17 43 C17 28 24 14 40 14 Z'
            : s === 'square' || s === 'chiseled'
            ? 'M40 14 C56 14 61 24 61 42 L59 58 C56 64 48 66 40 66 C32 66 24 64 21 58 L19 42 C19 24 24 14 40 14 Z'
            : s === 'heart' || s === 'petite'
            ? 'M40 14 C56 14 62 26 60 40 C58 54 48 64 40 67 C32 64 22 54 20 40 C18 26 24 14 40 14 Z'
            : s === 'oblong'
            ? 'M40 10 C51 10 57 22 57 40 C57 59 49 69 40 69 C31 69 23 59 23 40 C23 22 29 10 40 10 Z'
            : s === 'diamond'
            ? 'M40 14 C52 15 62 30 62 41 C62 50 50 64 40 67 C30 64 18 50 18 41 C18 30 28 15 40 14 Z'
            : 'M40 14 C54 14 60 26 60 41 C60 56 51 66 40 66 C29 66 20 56 20 41 C20 26 26 14 40 14 Z';
        return <path d={d} fill={config.skinTone} stroke="#ffffff" strokeOpacity="0.35" strokeWidth="2" />;
      })()}

      {/* EYE SHAPES */}
      {category === 'eye' && (() => {
        const e = optionId as AvatarEyeShape;
        const ry = e === 'round' || e === 'wide_set' ? 10.5 : e === 'hooded' || e === 'relaxed' || e === 'monolid' ? 6.5 : 8.5;
        return (
          <g>
            {[e === 'wide_set' ? 21 : 24, e === 'wide_set' ? 59 : 56].map((cx, i) => (
              <g key={cx}>
                <ellipse cx={cx} cy="42" rx="12" ry={ry} fill="#ffffff" />
                <circle cx={cx} cy="42" r={Math.min(7.2, ry - 0.8)} fill={eyeCol} />
                <circle cx={cx} cy="42" r="3.4" fill="#09090b" />
                <circle cx={cx - 2.2} cy="40" r="1.6" fill="#ffffff" />
                <path
                  d={`M${cx - 12} ${42 - (e === 'sharp' || e === 'upturned' ? 1 : 0)} Q${cx} ${42 - ry - 3} ${cx + 13} ${
                    42 - (e === 'doe' || e === 'sharp' || e === 'upturned' ? (i === 1 ? 4 : 1) : e === 'downturned' ? -3 : 0)
                  }`}
                  stroke="#09090b"
                  strokeWidth={e === 'doe' ? 3 : 2.2}
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ))}
          </g>
        );
      })()}

      {/* EYE MAKEUP */}
      {category === 'eyeMakeup' && (() => {
        const mk = optionId as AvatarEyeMakeup;
        return (
          <g>
            {[24, 56].map((cx, i) => {
              const side = i === 0 ? -1 : 1;
              return (
                <g key={cx}>
                  {(mk === 'smoky' || mk === 'cut_crease') && (
                    <ellipse cx={cx} cy="39" rx="14" ry="11" fill={mk === 'cut_crease' ? '#7c3aed' : '#18181b'} opacity="0.58" />
                  )}
                  {mk === 'glam_gold' && (
                    <ellipse cx={cx} cy="38" rx="14" ry="9" fill="#fbbf24" opacity="0.55" />
                  )}
                  {mk === 'rose_tint' && (
                    <ellipse cx={cx} cy="39" rx="14" ry="10" fill="#fb7185" opacity="0.48" />
                  )}
                  {mk === 'pastel_lilac' && (
                    <ellipse cx={cx} cy="39" rx="14" ry="10" fill="#c084fc" opacity="0.52" />
                  )}
                  {mk === 'kohl_kajal' && (
                    <ellipse cx={cx} cy="43" rx="13" ry="9.5" fill="#09090b" opacity="0.7" />
                  )}
                  <ellipse cx={cx} cy="43" rx="11.5" ry="7.8" fill="#ffffff" />
                  <circle cx={cx} cy="43" r="6" fill={eyeCol} />
                  <circle cx={cx} cy="43" r="3" fill="#09090b" />
                  <circle cx={cx - 1.8} cy="41.5" r="1.4" fill="#ffffff" />
                  {mk === 'glitter_tear' && (
                    <circle cx={cx + side * 8} cy="52" r="2.2" fill="#facc15" />
                  )}
                  <path
                    d={
                      mk === 'winged' || mk === 'neon_liner' || mk === 'cut_crease'
                        ? `M${cx - 11.5} 43 Q${cx} 33 ${cx + side * 16} 36`
                        : `M${cx - 11.5} 43 Q${cx} 33 ${cx + 11.5} 43`
                    }
                    stroke={mk === 'neon_liner' ? '#22d3ee' : '#09090b'}
                    strokeWidth={mk === 'winged' || mk === 'neon_liner' || mk === 'kohl_kajal' ? 3.2 : 2.2}
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* EYEBROWS */}
      {category === 'eyebrow' && (() => {
        const b = optionId as AvatarEyebrowStyle;
        const sw = b === 'bold' || b === 'thick_bushy' ? 6 : b === 'soft' || b === 'feathered' ? 3 : 4.2;
        const arch = b === 'high_arch' ? 24 : b === 'arched' ? 28 : b === 'straight' ? 42 : b === 'soft' ? 37 : 33;
        return (
          <g stroke={hairMain} strokeWidth={sw} strokeLinecap="round" fill="none">
            <path d={`M14 44 Q25 ${arch} 35 42`} />
            {b === 'slit' ? (
              <>
                <path d="M45 42 L54 36" />
                <path d="M58 37 L66 43" />
              </>
            ) : (
              <path d={`M45 42 Q55 ${arch} 66 44`} />
            )}
          </g>
        );
      })()}

      {/* NOSE SHAPES */}
      {category === 'nose' && (() => {
        const n = optionId as AvatarNoseStyle;
        const w = n === 'wide' || n === 'broad' ? 11.5 : n === 'sharp' || n === 'delicate' ? 5 : 8;
        return (
          <g stroke={shadeHexColor(config.skinTone, -42)} strokeWidth={n === 'delicate' ? '2.2' : '2.8'} strokeLinecap="round" strokeLinejoin="round" fill="none">
            {n !== 'button' && <path d={n === 'roman' ? 'M40 18 Q43 34 40 46' : 'M40 20 L40 46'} />}
            <path d={`M${40 - w} ${n === 'upturned' ? 48 : 50} Q40 ${n === 'upturned' ? 54 : 57} ${40 + w} ${n === 'upturned' ? 48 : 50}`} />
            <circle cx={40 - w + 1} cy="49" r="1.8" fill={shadeHexColor(config.skinTone, -46)} stroke="none" />
            <circle cx={40 + w - 1} cy="49" r="1.8" fill={shadeHexColor(config.skinTone, -46)} stroke="none" />
          </g>
        );
      })()}

      {/* MOUTH / LIPS */}
      {category === 'mouth' && (() => {
        const m = optionId as AvatarMouthDefault;
        if (m === 'grin' || m === 'tongue' || m === 'wide_smile') {
          return (
            <g>
              <path d={m === 'wide_smile' ? 'M15 35 Q40 59 65 35 Z' : 'M20 35 Q40 58 60 35 Z'} fill="#ffffff" stroke={lipCol} strokeWidth="3" strokeLinejoin="round" />
              {m === 'tongue' && (
                <path d="M32 45 Q40 65 48 45 Z" fill="#fb7185" stroke="#be123c" strokeWidth="1.5" />
              )}
            </g>
          );
        }
        if (m === 'vamp_fangs') {
          return (
            <g>
              <path d="M22 38 Q40 52 58 38 Z" fill="#7f1d1d" stroke={lipCol} strokeWidth="2.5" />
              <path d="M28 38 L31 48 L34 38 M46 38 L49 48 L52 38" fill="#ffffff" />
            </g>
          );
        }
        if (m === 'cat_mouth') {
          return (
            <path d="M22 40 Q31 48 40 40 Q49 48 58 40" stroke={lipCol} strokeWidth="3.8" strokeLinecap="round" fill="none" />
          );
        }
        if (m === 'kiss' || m === 'whistle') {
          return (
            <g fill={lipCol}>
              <circle cx="40" cy="41" r={m === 'whistle' ? 7 : 9.5} />
              <ellipse cx="40" cy="42" rx={m === 'whistle' ? 3.2 : 4} ry="3" fill="#7f1d1d" />
            </g>
          );
        }
        if (m === 'smirk') {
          return <path d="M24 44 Q42 46 58 34" stroke={lipCol} strokeWidth="4.5" strokeLinecap="round" fill="none" />;
        }
        if (m === 'pout') {
          return (
            <g fill={lipCol}>
              <path d="M26 40 Q34 33 40 37 Q46 33 54 40 Q40 44 26 40 Z" />
              <path d="M28 41 Q40 54 52 41 Z" />
            </g>
          );
        }
        if (m === 'chill') {
          return <path d="M24 42 Q40 45 56 42" stroke={lipCol} strokeWidth="4.5" strokeLinecap="round" fill="none" />;
        }
        const thick = m === 'full' ? 6 : 4;
        return (
          <g>
            <path d="M22 38 Q32 33 40 37 Q48 33 58 38 Q40 52 22 38 Z" fill={lipCol} opacity="0.88" />
            <path d="M22 38 Q40 51 58 38" stroke={shadeHexColor(lipCol, -24)} strokeWidth={thick * 0.45} strokeLinecap="round" fill="none" />
          </g>
        );
      })()}

      {/* FACIAL HAIR */}
      {category === 'facialHair' && (() => {
        const f = optionId as AvatarFacialHair;
        return (
          <g>
            <path d="M22 22 C22 50 30 62 40 62 C50 62 58 50 58 22" fill="#e2e8f0" opacity="0.22" />
            {f === 'none' && (
              <path d="M28 52 L52 28" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
            )}
            {(f === 'full_beard' || f === 'boxed_beard' || f === 'lumberjack') && (
              <path d={f === 'lumberjack' ? 'M19 32 C18 62 28 74 40 74 C52 74 62 62 61 32 C54 44 26 44 19 32 Z' : 'M20 34 C20 56 29 66 40 66 C51 66 60 56 60 34 C54 44 26 44 20 34 Z'} fill={hairMain} />
            )}
            {f === 'chin_strap' && (
              <path d="M20 34 C22 56 30 65 40 65 C50 65 58 56 60 34" stroke={hairMain} strokeWidth="4.8" strokeLinecap="round" fill="none" />
            )}
            {f === 'stubble' && (
              <path d="M21 36 C21 54 29 63 40 63 C51 63 59 54 59 36 C53 45 27 45 21 36 Z" fill={hairMain} opacity="0.38" />
            )}
            {f === 'soul_patch' && <ellipse cx="40" cy="52" rx="4" ry="6" fill={hairMain} />}
            {(f === 'goatee' || f === 'anchor') && <path d="M31 45 Q40 67 49 45 Z" fill={hairMain} />}
            {(f === 'handlebar' || f === 'walrus') && (
              <path d="M20 38 Q26 47 33 38 Q40 34 47 38 Q54 47 60 38" stroke={hairDark} strokeWidth={f === 'walrus' ? 6.5 : 4.5} strokeLinecap="round" fill="none" />
            )}
            {(f === 'moustache' || f === 'goatee' || f === 'anchor' || f === 'full_beard' || f === 'boxed_beard' || f === 'lumberjack') && (
              <path d="M26 39 Q34 32 40 36 Q46 32 54 39" stroke={hairDark} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            )}
          </g>
        );
      })()}

      {/* FACE DETAILS */}
      {category === 'faceDetail' && (() => {
        const d = optionId as AvatarFaceDetail;
        return (
          <g>
            <ellipse cx="40" cy="40" rx="22" ry="25" fill={config.skinTone} opacity="0.4" />
            {d === 'none' && <path d="M28 52 L52 28" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />}
            {d === 'freckles' && (
              <g fill="#78350f" opacity="0.8">
                <circle cx="28" cy="43" r="2.2" />
                <circle cx="34" cy="46" r="2" />
                <circle cx="25" cy="48" r="2" />
                <circle cx="52" cy="43" r="2.2" />
                <circle cx="46" cy="46" r="2" />
                <circle cx="55" cy="48" r="2" />
              </g>
            )}
            {d === 'beauty_mark' && <circle cx="50" cy="47" r="3.5" fill="#18181b" />}
            {d === 'dimples' && (
              <g stroke="#78350f" strokeWidth="2.2" fill="none" strokeLinecap="round">
                <path d="M25 48 Q28 52 25 56" />
                <path d="M55 48 Q52 52 55 56" />
              </g>
            )}
            {(d === 'bindi' || d === 'gold_bindi') && (
              <circle cx="40" cy="27" r="4.5" fill={d === 'gold_bindi' ? '#fbbf24' : '#dc2626'} />
            )}
            {d === 'nose_stud' && <circle cx="46" cy="44" r="3.6" fill="#fbbf24" />}
            {d === 'bandaid' && (
              <rect x="22" y="38" width="24" height="9" rx="3" transform="rotate(-14 34 42)" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
            )}
            {(d === 'hearts' || d === 'stars') && (
              <g fill={d === 'stars' ? '#facc15' : '#f43f5e'}>
                <circle cx="26" cy="45" r="3.8" />
                <circle cx="54" cy="45" r="3.8" />
              </g>
            )}
            {d === 'tear_drop' && <circle cx="53" cy="39" r="3.2" fill="#38bdf8" />}
            {d === 'lightning' && (
              <path d="M51 34 L45 43 L51 43 L46 53 L56 41 L50 41 Z" fill="#facc15" />
            )}
            {d === 'anime_blush' && (
              <g stroke="#fb7185" strokeWidth="2.2" strokeLinecap="round">
                <line x1="22" y1="42" x2="20" y2="48" />
                <line x1="27" y1="42" x2="25" y2="48" />
                <line x1="53" y1="42" x2="51" y2="48" />
                <line x1="58" y1="42" x2="56" y2="48" />
              </g>
            )}
            {d === 'scar' && (
              <line x1="26" y1="26" x2="34" y2="40" stroke="#991b1b" strokeWidth="2.8" strokeLinecap="round" />
            )}
          </g>
        );
      })()}

      {/* OUTFITS */}
      {category === 'outfit' && (() => {
        const o = optionId as AvatarOutfitStyle;
        return (
          <g>
            {o === 'tank' ? (
              <path d="M26 24 L32 24 L34 34 L46 34 L48 24 L54 24 L58 68 L22 68 Z" fill={outfitCol} />
            ) : (
              <path d="M16 34 Q24 22 40 24 Q56 22 64 34 L70 66 L58 68 L56 46 L56 68 L24 68 L24 46 L22 68 L10 66 Z" fill={outfitCol} />
            )}
            {o === 'hoodie' && (
              <g>
                <ellipse cx="40" cy="25" rx="13" ry="6" fill={outfitDark} />
                <line x1="40" y1="29" x2="40" y2="68" stroke="#e2e8f0" strokeWidth="1.6" />
                <path d="M28 54 L52 54 L55 67 L25 67 Z" fill={outfitDark} />
                <line x1="35" y1="30" x2="35" y2="48" stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="45" y1="30" x2="45" y2="48" stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )}
            {(o === 'jacket' || o === 'varsity' || o === 'leather_jacket' || o === 'flannel') && (
              <g>
                {o === 'varsity' && (
                  <>
                    <path d="M16 34 L24 46 L22 68 L10 66 Z" fill="#f8fafc" />
                    <path d="M64 34 L56 46 L58 68 L70 66 Z" fill="#f8fafc" />
                  </>
                )}
                <rect x="34" y="25" width="12" height="43" fill={o === 'leather_jacket' ? '#27272a' : '#f8fafc'} />
                <path d="M26 26 L34 46 L34 26 Z" fill={o === 'varsity' ? '#f8fafc' : outfitDark} />
                <path d="M54 26 L46 46 L46 26 Z" fill={o === 'varsity' ? '#f8fafc' : outfitDark} />
                {o === 'leather_jacket' && (
                  <line x1="34" y1="30" x2="38" y2="67" stroke="#e2e8f0" strokeWidth="1.8" />
                )}
                {o === 'flannel' && (
                  <path d="M18 42 H62 M18 54 H62" stroke="#18181b" strokeOpacity="0.35" strokeWidth="2.5" />
                )}
              </g>
            )}
            {o === 'trench' && (
              <g>
                <path d="M32 24 L40 48 L48 24 Z" fill="#f8fafc" />
                <path d="M25 25 L36 46 L32 25 Z" fill={outfitDark} />
                <path d="M55 25 L44 46 L48 25 Z" fill={outfitDark} />
                <rect x="24" y="52" width="32" height="5" fill={outfitDark} />
                <rect x="37" y="51" width="6" height="7" rx="1" fill="#fbbf24" />
              </g>
            )}
            {o === 'track_jacket' && (
              <g stroke="#f8fafc" strokeWidth="2.2">
                <line x1="40" y1="24" x2="40" y2="68" />
                <line x1="22" y1="30" x2="14" y2="66" />
                <line x1="58" y1="30" x2="66" y2="66" />
              </g>
            )}
            {o === 'puffer' && (
              <g stroke={outfitDark} strokeWidth="2.5">
                <line x1="20" y1="38" x2="60" y2="38" />
                <line x1="22" y1="52" x2="58" y2="52" />
                <line x1="40" y1="24" x2="40" y2="68" stroke="#e2e8f0" strokeWidth="1.8" />
              </g>
            )}
            {o === 'saree_drape' && (
              <g>
                <path d="M22 30 L52 68 L42 68 L18 40 Z" fill="#b45309" stroke="#fbbf24" strokeWidth="1.6" />
              </g>
            )}
            {o === 'blazer' && (
              <g>
                <path d="M32 24 L40 52 L48 24 Z" fill="#f8fafc" />
                <rect x="38.5" y="26" width="3" height="22" fill="#e11d48" />
                <path d="M27 25 L36 46 L33 25 Z" fill={outfitDark} />
                <path d="M53 25 L44 46 L47 25 Z" fill={outfitDark} />
                <rect x="46" y="42" width="7" height="3" fill="#e11d48" />
              </g>
            )}
            {o === 'sherwani' && (
              <g>
                <rect x="34" y="21" width="12" height="5" fill="#fbbf24" />
                <path d="M34 25 L42 36 L42 68" stroke="#fbbf24" strokeWidth="2.2" fill="none" />
                <circle cx="51" cy="39" r="2.6" fill="#e11d48" />
              </g>
            )}
            {o === 'kurta' && (
              <g>
                <rect x="37" y="25" width="6" height="26" fill={outfitDark} />
                <circle cx="40" cy="31" r="1.8" fill="#fbbf24" />
                <circle cx="40" cy="38" r="1.8" fill="#fbbf24" />
              </g>
            )}
            {o === 'nehru_vest' && (
              <g>
                <rect x="34" y="24" width="12" height="44" fill="#f8fafc" />
                <rect x="34" y="22" width="12" height="5" fill={outfitDark} />
                <circle cx="51" cy="40" r="2.2" fill="#fbbf24" />
              </g>
            )}
            {o === 'jersey' && (
              <g>
                <path d="M28 24 L40 38 L52 24" stroke="#f8fafc" strokeWidth="3" fill="none" />
                <text x="40" y="55" textAnchor="middle" fill="#f8fafc" fontSize="14" fontWeight="900">10</text>
              </g>
            )}
            {o === 'sweater' && (
              <path d="M32 24 L37 31 L40 27 L43 31 L48 24 Z" fill="#f8fafc" />
            )}
            {o === 'turtleneck' && (
              <rect x="31" y="18" width="18" height="10" rx="3" fill={outfitDark} />
            )}
          </g>
        );
      })()}

      {/* EYEWEAR */}
      {category === 'eyewear' && (() => {
        const ew = optionId as AvatarEyewear;
        if (ew === 'none') {
          return <path d="M26 54 L54 26" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />;
        }
        if (ew === 'visor' || ew === 'cyber_goggles') {
          return <rect x="12" y="28" width="56" height="22" rx="8" fill="#06b6d4" fillOpacity="0.5" stroke="#22d3ee" strokeWidth="3" />;
        }
        if (ew === 'monocle') {
          return (
            <g>
              <circle cx="52" cy="38" r="13" stroke="#fbbf24" strokeWidth="3.2" fill="rgba(255,255,255,0.16)" />
              <line x1="65" y1="40" x2="67" y2="64" stroke="#fbbf24" strokeWidth="2" />
            </g>
          );
        }
        if (ew === 'heart_shades') {
          return (
            <g stroke="#f43f5e" strokeWidth="2.5" fill="#e11d48">
              {[24, 56].map((cx) => (
                <path
                  key={cx}
                  d={`M${cx} 50 C${cx - 14} 40 ${cx - 8} 26 ${cx} 35 C${cx + 8} 26 ${cx + 14} 40 ${cx} 50 Z`}
                />
              ))}
              <line x1="34" y1="36" x2="46" y2="36" stroke="#fb7185" />
            </g>
          );
        }
        if (ew === 'cat_eye') {
          return (
            <g stroke="#18181b" strokeWidth="3" fill="#09090b">
              <path d="M10 30 L35 34 L33 48 Q20 50 13 43 Z" />
              <path d="M70 30 L45 34 L47 48 Q60 50 67 43 Z" />
              <line x1="35" y1="36" x2="45" y2="36" />
            </g>
          );
        }
        const dark = ew === 'shades' || ew === 'aviator' || ew === 'wayfarer';
        const frameCol = ew === 'aviator' || ew === 'tinted_amber' ? '#fbbf24' : '#e4e4e7';
        const fill = ew === 'tinted_amber' ? 'rgba(245,158,11,0.5)' : dark ? '#09090b' : 'rgba(255,255,255,0.16)';
        if (ew === 'round_specs') {
          return (
            <g stroke={frameCol} strokeWidth="3" fill={fill}>
              <circle cx="25" cy="40" r="12" />
              <circle cx="55" cy="40" r="12" />
              <line x1="37" y1="40" x2="43" y2="40" />
            </g>
          );
        }
        return (
          <g stroke={frameCol} strokeWidth={ew === 'rimless' ? '1.4' : '3'} fill={fill}>
            <rect x="12" y="30" width="24" height="18" rx="4" />
            <rect x="44" y="30" width="24" height="18" rx="4" />
            <line x1="36" y1="37" x2="44" y2="37" />
          </g>
        );
      })()}

      {/* ACCESSORIES */}
      {category === 'accessory' && (() => {
        const ac = optionId as AvatarAccessory;
        if (ac === 'none') return <path d="M26 54 L54 26" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />;
        if (ac === 'headphones') {
          return (
            <g>
              <path d="M18 46 C18 20 62 20 62 46" stroke="#e879f9" strokeWidth="5.5" fill="none" strokeLinecap="round" />
              <rect x="12" y="38" width="11" height="20" rx="5" fill="#a21caf" />
              <rect x="57" y="38" width="11" height="20" rx="5" fill="#a21caf" />
            </g>
          );
        }
        if (ac === 'cap' || ac === 'bucket_hat' || ac === 'cowboy') {
          return (
            <g>
              <path d="M16 44 C16 24 64 24 64 44 Z" fill={ac === 'cowboy' ? '#78350f' : ac === 'bucket_hat' ? '#0ea5e9' : '#2563eb'} />
              <path d={ac === 'cap' ? 'M16 44 L72 48 L60 44 Z' : 'M6 44 L74 44 L68 50 L12 50 Z'} fill={ac === 'cowboy' ? '#451a03' : ac === 'bucket_hat' ? '#0284c7' : '#1d4ed8'} />
            </g>
          );
        }
        if (ac === 'beanie' || ac === 'beret') {
          return (
            <g>
              <path d="M18 44 C18 20 62 20 62 44 Z" fill={ac === 'beret' ? '#be123c' : '#f43f5e'} />
              {ac === 'beanie' && <rect x="16" y="42" width="48" height="11" rx="5" fill="#be123c" />}
            </g>
          );
        }
        if (ac === 'bandana' || ac === 'headband') {
          return (
            <g>
              <rect x="14" y="32" width="52" height="15" rx="6" fill={ac === 'headband' ? '#f43f5e' : outfitCol} />
              {ac === 'bandana' && <path d="M58 40 L69 48 L64 54 Z" fill={outfitDark} />}
            </g>
          );
        }
        if (ac === 'cat_ears') {
          return (
            <g>
              <path d="M14 54 L20 20 L36 44 Z" fill="#f472b6" />
              <path d="M66 54 L60 20 L44 44 Z" fill="#f472b6" />
            </g>
          );
        }
        if (ac === 'devil_horns') {
          return (
            <g fill="#dc2626">
              <path d="M22 52 Q16 32 24 18 Q28 34 32 48 Z" />
              <path d="M58 52 Q64 32 56 18 Q52 34 48 48 Z" />
            </g>
          );
        }
        if (ac === 'earrings') {
          return (
            <g stroke="#fbbf24" strokeWidth="4" fill="none">
              <circle cx="26" cy="42" r="11" />
              <circle cx="54" cy="42" r="11" />
            </g>
          );
        }
        if (ac === 'flower') {
          return (
            <g transform="translate(40,40)">
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 11} cy={Math.sin((a * Math.PI) / 180) * 11} r="7.5" fill="#f472b6" />
              ))}
              <circle cx="0" cy="0" r="6" fill="#fbbf24" />
            </g>
          );
        }
        if (ac === 'tiara') {
          return (
            <g>
              <path d="M16 50 L24 32 L34 42 L40 22 L46 42 L56 32 L64 50 Z" fill="#e2e8f0" />
              <circle cx="40" cy="30" r="3" fill="#38bdf8" />
            </g>
          );
        }
        if (ac === 'crown') {
          return <path d="M18 54 L14 26 L29 38 L40 20 L51 38 L66 26 L62 54 Z" fill="#fbbf24" />;
        }
        return <ellipse cx="40" cy="36" rx="22" ry="7" stroke="#fde047" strokeWidth="5" fill="none" />;
      })()}

      {/* POSES */}
      {category === 'pose' && (() => {
        const poseId = optionId as AvatarPose;
        const skin = config.skinTone || '#e4a87c';
        return (
          <g>
            {/* Torso Silhouette */}
            <circle cx="40" cy="24" r="10" fill={skin} opacity="0.88" />
            <path d="M24 58 C24 44 31 38 40 38 C49 38 56 44 56 58 Z" fill={outfitCol} />
            {poseId === 'chill' && (
              <g stroke={outfitCol} strokeWidth="6" strokeLinecap="round">
                <line x1="25" y1="44" x2="21" y2="62" />
                <line x1="55" y1="44" x2="59" y2="62" />
              </g>
            )}
            {poseId === 'wave' && (
              <g>
                <path d="M54 44 Q66 30 62 18" stroke={outfitCol} strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="62" cy="16" r="5" fill={skin} />
              </g>
            )}
            {poseId === 'peace' && (
              <g>
                <path d="M54 46 Q64 36 58 24" stroke={outfitCol} strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="57" cy="24" r="4.5" fill={skin} />
                <line x1="55" y1="22" x2="52" y2="12" stroke={skin} strokeWidth="2.5" strokeLinecap="round" />
                <line x1="59" y1="22" x2="62" y2="12" stroke={skin} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )}
            {poseId === 'thumbs_up' && (
              <g>
                <path d="M54 46 Q65 40 60 28" stroke={outfitCol} strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="60" cy="28" r="5" fill={skin} />
                <line x1="59" y1="26" x2="59" y2="16" stroke={skin} strokeWidth="3.2" strokeLinecap="round" />
              </g>
            )}
            {poseId === 'heart_hands' && (
              <g>
                <path d="M26 46 Q34 36 37 32" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <path d="M54 46 Q46 36 43 32" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <path d="M40 34 C33 27 33 19 40 23 C47 19 47 27 40 34 Z" fill="#f43f5e" />
              </g>
            )}
            {poseId === 'shrug' && (
              <g>
                <path d="M25 46 Q15 36 18 28" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <path d="M55 46 Q65 36 62 28" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <ellipse cx="17" cy="26" rx="5" ry="3" fill={skin} />
                <ellipse cx="63" cy="26" rx="5" ry="3" fill={skin} />
              </g>
            )}
            {poseId === 'flex' && (
              <g>
                <path d="M25 44 L14 44 L16 26" stroke={outfitCol} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <path d="M55 44 L66 44 L64 26" stroke={outfitCol} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <circle cx="16" cy="24" r="4.8" fill={skin} />
                <circle cx="64" cy="24" r="4.8" fill={skin} />
              </g>
            )}
            {poseId === 'think' && (
              <g>
                <path d="M53 48 Q56 36 45 31" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <circle cx="44" cy="30" r="4.5" fill={skin} />
              </g>
            )}
            {poseId === 'selfie' && (
              <g>
                <path d="M54 46 Q65 38 61 24" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <rect x="55" y="12" width="11" height="17" rx="2.5" fill="#18181b" stroke="#38bdf8" strokeWidth="1.5" />
              </g>
            )}
            {poseId === 'party' && (
              <g>
                <path d="M25 44 Q16 28 20 14" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <path d="M55 44 Q64 28 60 14" stroke={outfitCol} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <circle cx="20" cy="13" r="4.5" fill={skin} />
                <circle cx="60" cy="13" r="4.5" fill={skin} />
              </g>
            )}
          </g>
        );
      })()}
    </svg>
  );
}
