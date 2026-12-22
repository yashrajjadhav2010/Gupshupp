import React, { useId } from 'react';
import {
  AvatarStickerPreset,
  CustomAvatarConfig,
  normalizeAvatarConfig,
  shadeHexColor,
} from '../../services/avatarStickerService';
import type { AvatarFaceShape, AvatarPose, AvatarStickerMotion } from '../../types/avatar';

export interface CustomAvatarSvgProps {
  config: CustomAvatarConfig;
  eyeStyle?: AvatarStickerPreset['eyeStyle'];
  mouthStyle?: AvatarStickerPreset['mouthStyle'];
  pose?: AvatarPose;
  animatedMotion?: AvatarStickerMotion | null;
  size?: number;
  className?: string;
  zoomMode?: 'portrait' | 'face';
  rounded?: 'circle' | 'rounded' | 'none';
  transparentBg?: boolean;
  svgRef?: React.Ref<SVGSVGElement>;
}

function getBitmojiHeadPath(shape: AvatarFaceShape): string {
  // 200x200 stage, head centered around x=100, y=88 (forehead ~44, chin ~135)
  if (shape === 'square' || shape === 'chiseled') {
    return 'M 100 44 C 123 44, 136 58, 135 84 C 134 102, 132 117, 124 125 C 117 132, 108 135, 100 135 C 92 135, 83 132, 76 125 C 68 117, 66 102, 65 84 C 64 58, 77 44, 100 44 Z';
  }
  if (shape === 'heart' || shape === 'petite') {
    return 'M 100 44 C 123 44, 137 59, 134 84 C 132 101, 123 116, 112 127 C 106 133, 103 136, 100 136 C 97 136, 94 133, 88 127 C 77 116, 68 101, 66 84 C 63 59, 77 44, 100 44 Z';
  }
  if (shape === 'diamond') {
    return 'M 100 43 C 120 44, 137 64, 136 88 C 135 104, 123 119, 111 129 C 105 134, 103 136, 100 136 C 97 136, 95 134, 89 129 C 77 119, 65 104, 64 88 C 63 64, 80 44, 100 43 Z';
  }
  if (shape === 'round') {
    return 'M 100 45 C 125 45, 138 62, 137 87 C 136 109, 123 128, 100 133 C 77 128, 64 109, 63 87 C 62 62, 75 45, 100 45 Z';
  }
  if (shape === 'oblong') {
    return 'M 100 42 C 119 42, 131 58, 131 86 C 131 107, 123 124, 113 132 C 107 136, 104 137, 100 137 C 96 137, 93 136, 87 132 C 77 124, 69 107, 69 86 C 69 58, 81 42, 100 42 Z';
  }
  // Classic balanced Bitmoji oval-tapered jaw
  return 'M 100 44 C 122 44, 135 59, 134 84 C 133 102, 126 118, 115 127 C 109 133, 104 135, 100 135 C 96 135, 91 133, 85 127 C 74 118, 67 102, 66 84 C 65 59, 78 44, 100 44 Z';
}

export function CustomAvatarSvg({
  config: rawConfig,
  eyeStyle = 'default',
  mouthStyle = 'default',
  pose,
  animatedMotion = null,
  size = 64,
  className = '',
  zoomMode = 'portrait',
  rounded = 'circle',
  transparentBg = false,
  svgRef,
}: CustomAvatarSvgProps) {
  const config = normalizeAvatarConfig(rawConfig);
  const activePose: AvatarPose = pose || config.pose || 'chill';
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const bgGradId = `av-bg-${uid}`;
  const skinGradId = `av-sk-${uid}`;
  const outGradId = `av-out-${uid}`;
  const hairGradId = `av-hr-${uid}`;
  const clipId = `av-clip-${uid}`;

  const skinDark = shadeHexColor(config.skinTone, -34);
  const skinMid = shadeHexColor(config.skinTone, -18);
  const skinLight = shadeHexColor(config.skinTone, 14);
  const hairDark = shadeHexColor(config.hairColor, -26);
  const hairSoftLight = shadeHexColor(config.hairColor, 18);
  const hairHighlight =
    config.hairHighlight && config.hairHighlight !== 'none'
      ? config.hairHighlight
      : hairSoftLight;
  const outfitDark = shadeHexColor(config.outfitColor, -30);
  const outfitDeep = shadeHexColor(config.outfitColor, -48);
  const outfitLight = shadeHexColor(config.outfitColor, 18);
  const lipDark = shadeHexColor(config.lipColor, -32);

  const cx = 100;
  const eyeY = 85;
  const eyeOffset = 18.5;
  const mouthY = 115;
  const headPath = getBitmojiHeadPath(config.faceShape);

  const effectiveMouth = mouthStyle === 'default' ? config.mouthDefault : mouthStyle;
  const viewBox = zoomMode === 'face' ? '34 24 132 132' : '0 0 200 200';
  const sleeveColor =
    config.outfitStyle === 'tank'
      ? config.skinTone
      : config.outfitStyle === 'varsity' || config.outfitStyle === 'nehru_vest'
      ? '#f8fafc'
      : config.outfitColor;

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgGradId} cx="50%" cy="34%" r="72%">
          <stop offset="0%" stopColor={config.bgColor} />
          <stop offset="100%" stopColor={config.bgGradientEnd || '#cbd5e1'} />
        </radialGradient>
        <linearGradient id={skinGradId} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={skinLight} />
          <stop offset="62%" stopColor={config.skinTone} />
          <stop offset="100%" stopColor={skinMid} />
        </linearGradient>
        <linearGradient id={outGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={outfitLight} />
          <stop offset="45%" stopColor={config.outfitColor} />
          <stop offset="100%" stopColor={outfitDark} />
        </linearGradient>
        <linearGradient id={hairGradId} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor={hairSoftLight} />
          <stop offset="48%" stopColor={config.hairColor} />
          <stop offset="100%" stopColor={hairDark} />
        </linearGradient>
        <clipPath id={clipId}>
          {rounded === 'circle' ? (
            <circle cx={100} cy={100} r={99} />
          ) : rounded === 'rounded' ? (
            <rect x="0" y="0" width="200" height="200" rx="34" />
          ) : (
            <rect x="0" y="0" width="200" height="200" />
          )}
        </clipPath>
      </defs>

      <g clipPath={zoomMode === 'face' ? undefined : `url(#${clipId})`}>
        {/* Clean Studio Backdrop */}
        <rect
          data-avatar-bg="true"
          x="0"
          y="0"
          width="200"
          height="200"
          fill={`url(#${bgGradId})`}
          opacity={transparentBg ? 0 : 1}
        />
        <circle
          data-avatar-bg="true"
          cx={100}
          cy={82}
          r={70}
          fill="rgba(255,255,255,0.08)"
          opacity={transparentBg ? 0 : 1}
        />

        {/* Halo behind head */}
        {config.accessory === 'halo' && (
          <ellipse
            cx={100}
            cy={24}
            rx={32}
            ry={7.5}
            fill="none"
            stroke="#fde047"
            strokeWidth="5.5"
          />
        )}

        {/* BACK HAIR LAYERS */}
        {(config.hairStyle === 'long' ||
          config.hairStyle === 'wavy' ||
          config.hairStyle === 'bangs_long' ||
          config.hairStyle === 'half_up') && (
          <g fill={hairDark}>
            <path
              d={
                config.hairStyle === 'long' || config.hairStyle === 'bangs_long'
                  ? 'M 54 68 C 46 108, 42 156, 52 195 L 148 195 C 158 156, 154 108, 146 68 C 140 30, 60 30, 54 68 Z'
                  : config.hairStyle === 'half_up'
                  ? 'M 54 68 C 46 100, 46 138, 56 168 L 144 168 C 154 138, 154 100, 146 68 C 140 30, 60 30, 54 68 Z'
                  : 'M 52 68 C 43 96, 48 124, 44 148 C 42 162, 54 176, 68 176 L 132 176 C 146 176, 158 162, 156 148 C 152 124, 157 96, 148 68 C 140 30, 60 30, 52 68 Z'
              }
            />
          </g>
        )}

        {(config.hairStyle === 'wolf_cut' || config.hairStyle === 'shoulder_shag') && (
          <path
            d="M 55 70 C 48 96, 44 122, 36 142 C 44 144, 52 138, 56 148 C 64 156, 78 154, 100 154 C 122 154, 136 156, 144 148 C 148 138, 156 144, 164 142 C 156 122, 152 96, 145 70 C 138 30, 62 30, 55 70 Z"
            fill={hairDark}
          />
        )}

        {config.hairStyle === 'mullet' && (
          <path
            d="M 60 76 L 56 134 C 55 148, 64 158, 74 154 L 83 144 L 100 153 L 117 144 L 126 154 C 136 158, 145 148, 144 134 L 140 76 Z"
            fill={hairDark}
          />
        )}

        {config.hairStyle === 'afro' && (
          <g fill={hairDark}>
            <circle cx={100} cy={68} r={54} />
            <circle cx={56} cy={78} r={22} />
            <circle cx={144} cy={78} r={22} />
          </g>
        )}

        {config.hairStyle === 'bob' && (
          <path
            d="M 54 66 C 46 92, 48 120, 62 134 L 138 134 C 152 120, 154 92, 146 66 C 140 32, 60 32, 54 66 Z"
            fill={hairDark}
          />
        )}

        {config.hairStyle === 'ponytail' && (
          <path
            d="M 122 50 C 154 44, 166 78, 156 116 C 150 136, 138 144, 134 128 C 142 98, 138 72, 118 62 Z"
            fill={hairDark}
          />
        )}

        {(config.hairStyle === 'braids' || config.hairStyle === 'french_braids') && (
          <g fill={hairDark}>
            {[-1, 1].map((side) => (
              <g key={side}>
                {[0, 1, 2, 3, 4].map((idx) => (
                  <ellipse
                    key={idx}
                    cx={100 + side * (39 + idx * 0.6)}
                    cy={102 + idx * 14}
                    rx={7.2 - idx * 0.4}
                    ry={8.2}
                  />
                ))}
                <rect
                  x={100 + side * 41.5 - 4}
                  y={168}
                  width={8}
                  height={4}
                  rx={2}
                  fill="#ec4899"
                />
              </g>
            ))}
          </g>
        )}

        {config.hairStyle === 'dreads' && (
          <g fill={hairDark}>
            {([-1, 1] as const).map((side) => (
              <g key={side}>
                {[0, 1, 2].map((col) => (
                  <rect
                    key={col}
                    x={100 + side * (35 + col * 5) - 3.6}
                    y={72 + col * 4}
                    width={7.2}
                    height={82 - col * 5}
                    rx={3.6}
                  />
                ))}
              </g>
            ))}
          </g>
        )}

        {config.hairStyle === 'hijab' && (
          <path
            d="M 55 86 C 55 34, 145 34, 145 86 L 154 166 C 134 176, 66 176, 46 166 Z"
            fill={config.outfitColor}
          />
        )}

        {/* OUTFIT & SHOULDERS (Clean cel-shaded Bitmoji bust + collar folds) */}
        <g>
          {/* Base Torso / Shoulders */}
          <path
            d="M 24 205 C 26 172, 46 154, 80 147 L 120 147 C 154 154, 174 172, 176 205 Z"
            fill={config.outfitStyle === 'tank' ? `url(#${skinGradId})` : `url(#${outGradId})`}
          />

          {/* Tank Top Bodice */}
          {config.outfitStyle === 'tank' && (
            <path
              d="M 63 152 L 73 150 C 76 168, 124 168, 127 150 L 137 152 L 146 205 L 54 205 Z"
              fill={`url(#${outGradId})`}
            />
          )}

          {/* Open Bitmoji Hoodie with Zip, Grommets & Kangaroo Pocket */}
          {config.outfitStyle === 'hoodie' && (
            <g>
              <path
                d="M 78 148 Q 100 160 122 148 L 116 205 L 84 205 Z"
                fill="#fbbf24"
              />
              <path
                d="M 78 148 Q 100 162 122 148 L 121 154 Q 100 168 79 154 Z"
                fill="#f59e0b"
              />
              <path
                d="M 74 147 C 75 168, 82 186, 86 205 L 74 205 C 70 184, 65 166, 64 150 Z"
                fill={outfitDark}
              />
              <path
                d="M 126 147 C 125 168, 118 186, 114 205 L 126 205 C 130 184, 135 166, 136 150 Z"
                fill={outfitDark}
              />
              <path
                d="M 73 142 C 62 149, 60 162, 70 167 C 76 162, 81 154, 83 148 Z"
                fill={config.outfitColor}
                stroke={outfitDeep}
                strokeWidth="1.4"
              />
              <path
                d="M 127 142 C 138 149, 140 162, 130 167 C 124 162, 119 154, 117 148 Z"
                fill={config.outfitColor}
                stroke={outfitDeep}
                strokeWidth="1.4"
              />
              <path d="M 38 184 Q 44 194 46 205" stroke={outfitDeep} strokeWidth="1.6" fill="none" opacity="0.5" />
              <path d="M 162 184 Q 156 194 154 205" stroke={outfitDeep} strokeWidth="1.6" fill="none" opacity="0.5" />
              <path d="M 68 188 L 132 188 L 138 205 L 62 205 Z" fill={outfitDark} opacity="0.5" />
              <circle cx={80} cy={164} r={2.4} fill="#cbd5e1" />
              <circle cx={120} cy={164} r={2.4} fill="#cbd5e1" />
              <path
                d="M 80 165 Q 78 184 79 205"
                stroke="#f8fafc"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 120 165 Q 122 184 121 205"
                stroke="#f8fafc"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          )}

          {/* Denim / Varsity / Leather / Flannel / Trench Jacket */}
          {(config.outfitStyle === 'jacket' ||
            config.outfitStyle === 'varsity' ||
            config.outfitStyle === 'leather_jacket' ||
            config.outfitStyle === 'flannel' ||
            config.outfitStyle === 'trench') && (
            <g>
              {config.outfitStyle === 'varsity' && (
                <>
                  <path d="M 24 205 C 26 175, 42 158, 60 151 L 60 205 Z" fill="#f8fafc" />
                  <path d="M 176 205 C 174 175, 158 158, 140 151 L 140 205 Z" fill="#f8fafc" />
                </>
              )}
              {config.outfitStyle === 'flannel' && (
                <g stroke="#18181b" strokeOpacity="0.28" strokeWidth="4">
                  <path d="M 38 175 H 162 M 32 190 H 168" />
                  <path d="M 60 155 V 205 M 140 155 V 205" />
                </g>
              )}
              <path
                d="M 80 148 L 120 148 L 114 205 L 86 205 Z"
                fill={config.outfitStyle === 'leather_jacket' ? '#27272a' : '#f8fafc'}
              />
              <path
                d="M 75 147 L 91 178 L 84 185 L 62 157 Z"
                fill={config.outfitStyle === 'varsity' ? '#f8fafc' : outfitDark}
              />
              <path
                d="M 125 147 L 109 178 L 116 185 L 138 157 Z"
                fill={config.outfitStyle === 'varsity' ? '#f8fafc' : outfitDark}
              />
              {(config.outfitStyle === 'jacket' || config.outfitStyle === 'flannel') && (
                <>
                  <rect x={58} y={175} width={18} height={16} rx={2.5} fill={outfitDark} opacity="0.7" />
                  <rect x={124} y={175} width={18} height={16} rx={2.5} fill={outfitDark} opacity="0.7" />
                </>
              )}
              {config.outfitStyle === 'leather_jacket' && (
                <>
                  <line x1={82} y1={154} x2={90} y2={205} stroke="#e2e8f0" strokeWidth="2.4" />
                  <circle cx={68} cy={156} r={2} fill="#e2e8f0" />
                  <circle cx={132} cy={156} r={2} fill="#e2e8f0" />
                </>
              )}
              {config.outfitStyle === 'trench' && (
                <>
                  <rect x={60} y={190} width={80} height={8} rx={2} fill={outfitDark} />
                  <rect x={93} y={189} width={14} height={10} rx={2} fill="#fbbf24" />
                </>
              )}
            </g>
          )}

          {config.outfitStyle === 'puffer' && (
            <g>
              <path d="M 42 172 Q 100 180 158 172" fill="none" stroke={outfitDeep} strokeWidth="2.8" opacity="0.58" />
              <path d="M 30 190 Q 100 198 170 190" fill="none" stroke={outfitDeep} strokeWidth="2.8" opacity="0.58" />
              <line x1={100} y1={148} x2={100} y2={205} stroke="#e2e8f0" strokeWidth="2.6" />
              <rect x={81} y={141} width={38} height={15} rx={5} fill={outfitDark} />
            </g>
          )}

          {config.outfitStyle === 'track_jacket' && (
            <g stroke="#f8fafc" strokeWidth="3.2" fill="none">
              <line x1={100} y1={146} x2={100} y2={205} />
              <path d="M 62 152 L 42 205 M 138 152 L 158 205" />
            </g>
          )}

          {config.outfitStyle === 'saree_drape' && (
            <g>
              <path d="M 62 149 L 142 205 L 110 205 L 44 166 Z" fill="#b45309" />
              <path d="M 62 149 L 142 205" stroke="#fbbf24" strokeWidth="3.5" />
              <path d="M 44 166 L 110 205" stroke="#fbbf24" strokeWidth="3.2" />
            </g>
          )}

          {config.outfitStyle === 'sherwani' && (
            <g>
              <path d="M 82 144 L 118 144 L 116 154 L 84 154 Z" fill="#fbbf24" />
              <path d="M 84 150 L 104 170 L 104 205" stroke="#fbbf24" strokeWidth="3.2" fill="none" />
              {[164, 178, 192].map((by) => (
                <circle key={by} cx={104} cy={by} r={2.4} fill="#fbbf24" />
              ))}
              <circle cx={126} cy={176} r={3.6} fill="#e11d48" stroke="#fbbf24" strokeWidth="1.4" />
            </g>
          )}

          {/* Kurta / Nehru Vest / Blazer / Jersey / Turtleneck */}
          {config.outfitStyle === 'kurta' && (
            <g>
              <path d="M 83 146 L 117 146 L 114 155 L 86 155 Z" fill={outfitDark} stroke="#fbbf24" strokeWidth="1.4" />
              <rect x={95} y={152} width={10} height={46} rx={3} fill={outfitDark} />
              <circle cx={100} cy={162} r={2} fill="#fbbf24" />
              <circle cx={100} cy={173} r={2} fill="#fbbf24" />
              <circle cx={100} cy={184} r={2} fill="#fbbf24" />
            </g>
          )}

          {config.outfitStyle === 'nehru_vest' && (
            <g>
              <path d="M 79 147 L 121 147 L 116 205 L 84 205 Z" fill="#f8fafc" />
              <path d="M 82 146 L 118 146 L 114 156 L 86 156 Z" fill={outfitDark} />
              <rect x={125} y={172} width={14} height={5} rx={2} fill="#fbbf24" />
              {[162, 174, 186].map((by) => (
                <circle key={by} cx={100} cy={by} r={2.2} fill="#fbbf24" />
              ))}
            </g>
          )}

          {config.outfitStyle === 'blazer' && (
            <g>
              <path d="M 78 147 L 122 147 L 100 202 Z" fill="#f8fafc" />
              <path d="M 97 152 L 103 152 L 105 196 L 100 203 L 95 196 Z" fill="#e11d48" />
              <path d="M 70 148 L 88 184 L 82 192 L 62 162 Z" fill={outfitDark} />
              <path d="M 130 148 L 112 184 L 118 192 L 138 162 Z" fill={outfitDark} />
              <rect x={124} y={178} width={13} height={5} rx={1.5} fill="#e11d48" />
            </g>
          )}

          {config.outfitStyle === 'jersey' && (
            <g>
              <path
                d="M 76 147 L 100 172 L 124 147"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <text x="100" y="196" textAnchor="middle" fill="#f8fafc" fontSize="18" fontWeight="900">
                10
              </text>
            </g>
          )}

          {config.outfitStyle === 'turtleneck' && (
            <g>
              <rect x={82} y={139} width={36} height={16} rx={6} fill={outfitDark} />
              <path d="M 85 157 Q 100 174 115 157" stroke="#e2e8f0" strokeWidth="1.6" fill="none" />
            </g>
          )}

          {/* Prep Sweater (Oxford Collar) & Street Tee */}
          {config.outfitStyle === 'sweater' && (
            <g>
              <path d="M 82 147 L 93 160 L 100 153 L 107 160 L 118 147 Z" fill="#f8fafc" />
              <path d="M 79 147 Q 100 165 121 147" fill="none" stroke={outfitDark} strokeWidth="5.2" strokeLinecap="round" />
            </g>
          )}

          {config.outfitStyle === 'tee' && (
            <g>
              <path d="M 79 147 Q 100 165 121 147" fill="none" stroke={outfitDark} strokeWidth="5.5" strokeLinecap="round" />
              <circle cx={100} cy={184} r={9} fill="#f8fafc" opacity="0.9" />
            </g>
          )}
        </g>

        {/* SCULPTED NECK + UNDER-CHIN & CLAVICLE CEL SHADOWS */}
        <g>
          <path
            d="M 85 122 L 115 122 L 117 151 Q 100 163 83 151 Z"
            fill={config.skinTone}
          />
          {/* Deep soft cast shadow under chin */}
          <path
            d="M 85 126 Q 100 143 115 126 L 115 137 Q 100 150 85 137 Z"
            fill={skinDark}
            opacity="0.62"
          />
          {/* Subtle Collarbone Shadows */}
          <path
            d="M 86 153 Q 95 157 98 154 M 114 153 Q 105 157 102 154"
            stroke={skinMid}
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />
        </g>

        {/* SHADED EARS + INNER CONCHA FOLDS */}
        {config.hairStyle !== 'hijab' && (
          <g>
            {([-1, 1] as const).map((side) => {
              const ex = cx + side * 34.5;
              const ey = 91;
              return (
                <g key={side}>
                  <path
                    d={
                      side === -1
                        ? `M ${ex + 3} ${ey - 10} C ${ex - 8} ${ey - 12}, ${ex - 9} ${ey + 3}, ${ex - 3} ${ey + 11} C ${ex + 1} ${ey + 15}, ${ex + 5} ${ey + 11}, ${ex + 5} ${ey + 5} Z`
                        : `M ${ex - 3} ${ey - 10} C ${ex + 8} ${ey - 12}, ${ex + 9} ${ey + 3}, ${ex + 3} ${ey + 11} C ${ex - 1} ${ey + 15}, ${ex - 5} ${ey + 11}, ${ex - 5} ${ey + 5} Z`
                    }
                    fill={config.skinTone}
                    stroke={skinMid}
                    strokeWidth="1"
                  />
                  {/* Inner ear shadow fold */}
                  <path
                    d={
                      side === -1
                        ? `M ${ex - 1.5} ${ey - 5} C ${ex - 4.5} ${ey - 2}, ${ex - 3.5} ${ey + 6}, ${ex + 1} ${ey + 7}`
                        : `M ${ex + 1.5} ${ey - 5} C ${ex + 4.5} ${ey - 2}, ${ex + 3.5} ${ey + 6}, ${ex - 1} ${ey + 7}`
                    }
                    fill="none"
                    stroke={skinDark}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    opacity="0.75"
                  />
                  {config.accessory === 'earrings' && (
                    <circle
                      cx={ex - side * 1}
                      cy={ey + 13}
                      r={4.8}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.4"
                    />
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* HEAD BASE */}
        <path d={headPath} fill={`url(#${skinGradId})`} />

        {/* Soft Cheek Blush */}
        {config.blush !== 'none' && (
          <g
            fill={
              config.blush === 'rosy'
                ? 'rgba(244, 114, 182, 0.28)'
                : config.blush === 'peach'
                ? 'rgba(251, 146, 60, 0.24)'
                : config.blush === 'sunkissed' || config.blush === 'sunburn_nose'
                ? 'rgba(249, 115, 22, 0.24)'
                : config.blush === 'berry'
                ? 'rgba(190, 24, 93, 0.25)'
                : config.blush === 'bronze_contour'
                ? 'rgba(146, 64, 14, 0.2)'
                : 'rgba(244, 114, 182, 0.14)'
            }
          >
            <ellipse cx={75} cy={98} rx={9.5} ry={5} />
            <ellipse cx={125} cy={98} rx={9.5} ry={5} />
            {config.blush === 'sunburn_nose' && <ellipse cx={100} cy={96} rx={14} ry={4.2} />}
          </g>
        )}

        {/* Face Details */}
        {config.faceDetail === 'freckles' && (
          <g fill={skinDark} opacity="0.72">
            {[
              [75, 95], [81, 97], [72, 99],
              [125, 95], [119, 97], [128, 99],
            ].map(([fx, fy], i) => (
              <circle key={i} cx={fx} cy={fy} r={1.15} />
            ))}
          </g>
        )}
        {config.faceDetail === 'beauty_mark' && (
          <circle cx={116} cy={104} r={1.55} fill="#3f2214" />
        )}
        {config.faceDetail === 'dimples' && (
          <g stroke={skinDark} strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.65">
            <path d="M 81 110 Q 83 114 81 118" />
            <path d="M 119 110 Q 117 114 119 118" />
          </g>
        )}
        {(config.faceDetail === 'bindi' || config.faceDetail === 'gold_bindi') && (
          <g>
            <circle cx={100} cy={69} r={2.6} fill={config.faceDetail === 'gold_bindi' ? '#fbbf24' : '#dc2626'} />
            <circle cx={99.3} cy={68.3} r={0.75} fill={config.faceDetail === 'gold_bindi' ? '#fef08a' : '#fca5a5'} />
          </g>
        )}
        {config.faceDetail === 'nose_stud' && (
          <circle cx={106} cy={99} r={1.65} fill="#fde047" stroke="#b45309" strokeWidth="0.4" />
        )}
        {config.faceDetail === 'bandaid' && (
          <g transform="translate(79 98) rotate(-14)">
            <rect x="-7" y="-2.8" width="14" height="5.6" rx="1.8" fill="#fde68a" stroke="#d97706" strokeWidth="0.6" />
          </g>
        )}
        {config.faceDetail === 'hearts' && (
          <g fill="#f43f5e">
            {[77, 123].map((hx) => (
              <path
                key={hx}
                d={`M ${hx} 102 C ${hx - 4.2} 99, ${hx - 2.4} 94.5, ${hx} 97 C ${hx + 2.4} 94.5, ${hx + 4.2} 99, ${hx} 102 Z`}
              />
            ))}
          </g>
        )}
        {config.faceDetail === 'stars' && (
          <g fill="#facc15" stroke="#ca8a04" strokeWidth="0.4">
            {[77, 123].map((sx) => (
              <circle key={sx} cx={sx} cy={98} r={2.8} />
            ))}
          </g>
        )}
        {config.faceDetail === 'tear_drop' && (
          <path d="M 119 92 Q 116 97 119 100 Q 122 97 119 92 Z" fill="#38bdf8" />
        )}
        {config.faceDetail === 'lightning' && (
          <path d="M 122 93 L 118 99 L 122 99 L 119 106 L 126 98 L 121 98 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="0.5" />
        )}
        {config.faceDetail === 'anime_blush' && (
          <g stroke="#fb7185" strokeWidth="1.4" strokeLinecap="round" opacity="0.85">
            {[72, 76, 80, 118, 122, 126].map((ax) => (
              <line key={ax} x1={ax} y1={95} x2={ax - 1.5} y2={100} />
            ))}
          </g>
        )}
        {config.faceDetail === 'scar' && (
          <path d="M 79 68 L 86 80" stroke={skinDark} strokeWidth="1.8" strokeLinecap="round" />
        )}

        {/* Facial Hair */}
        {config.facialHair !== 'none' && (
          <g>
            {(config.facialHair === 'full_beard' ||
              config.facialHair === 'boxed_beard' ||
              config.facialHair === 'lumberjack' ||
              config.facialHair === 'stubble') && (
              <path
                d={
                  config.facialHair === 'lumberjack'
                    ? 'M 66 92 C 65 130, 82 145, 100 146 C 118 145, 135 130, 134 92 C 125 104, 112 103, 100 102 C 88 103, 75 104, 66 92 Z'
                    : 'M 67 93 C 67 124, 83 136, 100 137 C 117 136, 133 124, 133 93 C 125 104, 112 103, 100 102 C 88 103, 75 104, 67 93 Z'
                }
                fill={hairDark}
                opacity={config.facialHair === 'stubble' ? 0.25 : config.facialHair === 'boxed_beard' ? 0.78 : 0.92}
              />
            )}
            {config.facialHair === 'chin_strap' && (
              <path
                d="M 68 95 C 69 124, 84 134, 100 134 C 116 134, 131 124, 132 95"
                stroke={hairDark}
                strokeWidth="4.2"
                strokeLinecap="round"
                fill="none"
              />
            )}
            {config.facialHair === 'soul_patch' && (
              <ellipse cx={100} cy={125} rx={3.5} ry={4.8} fill={hairDark} />
            )}
            {(config.facialHair === 'goatee' || config.facialHair === 'anchor') && (
              <path d="M 88 122 Q 100 139 112 122 Q 100 126 88 122 Z" fill={hairDark} opacity="0.88" />
            )}
            {(config.facialHair === 'moustache' ||
              config.facialHair === 'handlebar' ||
              config.facialHair === 'walrus' ||
              config.facialHair === 'goatee' ||
              config.facialHair === 'anchor' ||
              config.facialHair === 'full_beard' ||
              config.facialHair === 'boxed_beard' ||
              config.facialHair === 'lumberjack') && (
              <path
                d={
                  config.facialHair === 'handlebar' || config.facialHair === 'walrus'
                    ? 'M 100 105 Q 88 103 81 112 Q 77 110 77 106 Q 82 110 88 107 Q 95 107 100 108 Q 105 107 112 107 Q 118 110 123 106 Q 123 110 119 112 Q 112 103 100 105 Z'
                    : 'M 100 105 Q 90 103 83 109 Q 93 107 100 108 Q 107 107 117 109 Q 110 103 100 105 Z'
                }
                fill={hairDark}
              />
            )}
          </g>
        )}

        {/* TAPERED BITMOJI EYEBROWS */}
        <g fill={hairDark}>
          {([-1, 1] as const).map((side) => {
            const bx = cx + side * eyeOffset;
            const by = eyeY - 12.5;
            const hMult = config.eyebrowStyle === 'bold' || config.eyebrowStyle === 'thick_bushy' ? 1.45 : config.eyebrowStyle === 'soft' || config.eyebrowStyle === 'feathered' ? 0.78 : 1.0;
            const archLift = config.eyebrowStyle === 'high_arch' ? 5.6 : config.eyebrowStyle === 'arched' ? 4.2 : config.eyebrowStyle === 'straight' ? 0.2 : 1.8;

            if (config.eyebrowStyle === 'slit' && side === 1) {
              return (
                <g key={side}>
                  <path d={`M ${bx - 11} ${by + 1} Q ${bx - 4} ${by - 3.5} ${bx + 2} ${by - 2.5} L ${bx + 1} ${by + 0.5} Q ${bx - 5} ${by} ${bx - 11} ${by + 2.5} Z`} />
                  <path d={`M ${bx + 4.5} ${by - 2} L ${bx + 12} ${by + 1.5} L ${bx + 10.5} ${by + 3} L ${bx + 4} ${by + 0.2} Z`} />
                </g>
              );
            }

            return (
              <path
                key={side}
                d={
                  side === -1
                    ? `M ${bx + 10} ${by + 0.5} Q ${bx - 1} ${by - 3.5 - archLift * hMult} ${bx - 11.5} ${by + 2} Q ${bx - 2} ${by - 0.5 - archLift * 0.4} ${bx + 9.5} ${by + 2.8} Z`
                    : `M ${bx - 10} ${by + 0.5} Q ${bx + 1} ${by - 3.5 - archLift * hMult} ${bx + 11.5} ${by + 2} Q ${bx + 2} ${by - 0.5 - archLift * 0.4} ${bx - 9.5} ${by + 2.8} Z`
                }
              />
            );
          })}
        </g>

        {/* EXPRESSIVE ALMOND BITMOJI EYES */}
        {eyeStyle === 'heart' ? (
          <g fill="#e11d48">
            {([-1, 1] as const).map((side) => {
              const ex = cx + side * eyeOffset;
              return (
                <path
                  key={side}
                  d={`M ${ex} ${eyeY + 7} C ${ex - 11} ${eyeY - 2}, ${ex - 5} ${eyeY - 11}, ${ex} ${eyeY - 3.5} C ${ex + 5} ${eyeY - 11}, ${ex + 11} ${eyeY - 2}, ${ex} ${eyeY + 7} Z`}
                />
              );
            })}
          </g>
        ) : eyeStyle === 'laugh' || eyeStyle === 'soft' ? (
          <g stroke="#18181b" strokeWidth="3.2" strokeLinecap="round" fill="none">
            <path d={`M ${cx - eyeOffset - 8} ${eyeY + 2} Q ${cx - eyeOffset} ${eyeY - 7} ${cx - eyeOffset + 8} ${eyeY + 2}`} />
            <path d={`M ${cx + eyeOffset - 8} ${eyeY + 2} Q ${cx + eyeOffset} ${eyeY - 7} ${cx + eyeOffset + 8} ${eyeY + 2}`} />
          </g>
        ) : eyeStyle === 'sleepy' ? (
          <g stroke="#18181b" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d={`M ${cx - eyeOffset - 8} ${eyeY} Q ${cx - eyeOffset} ${eyeY + 6} ${cx - eyeOffset + 8} ${eyeY}`} />
            <path d={`M ${cx + eyeOffset - 8} ${eyeY} Q ${cx + eyeOffset} ${eyeY + 6} ${cx + eyeOffset + 8} ${eyeY}`} />
          </g>
        ) : (
          <g>
            {([-1, 1] as const).map((side) => {
              const ex = cx + side * (config.eyeShape === 'wide_set' ? eyeOffset + 2 : eyeOffset);
              const isWinkClosed = eyeStyle === 'wink' && side === 1;
              if (isWinkClosed) {
                return (
                  <path
                    key={side}
                    d={`M ${ex - 8} ${eyeY + 2} Q ${ex} ${eyeY - 7} ${ex + 8} ${eyeY + 2}`}
                    stroke="#18181b"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                );
              }
              const ew = eyeStyle === 'shock' ? 11.2 : 10.2;
              const ehTop =
                eyeStyle === 'shock'
                  ? 9.5
                  : config.eyeShape === 'round' || config.eyeShape === 'wide_set'
                  ? 8.8
                  : config.eyeShape === 'hooded' || config.eyeShape === 'relaxed' || config.eyeShape === 'monolid'
                  ? 5.6
                  : 7.4;
              const ehBot =
                eyeStyle === 'shock' ? 7.8 : config.eyeShape === 'round' ? 6.8 : 5.4;
              const irisR = eyeStyle === 'shock' ? 4.8 : 5.4;

              return (
                <g key={side}>
                  {/* Eye Shadow / Liner Underlays */}
                  {(config.eyeMakeup === 'smoky' || config.eyeMakeup === 'kohl_kajal') && (
                    <ellipse cx={ex} cy={eyeY - 1.5} rx={12.8} ry={9.5} fill="#18181b" opacity={config.eyeMakeup === 'kohl_kajal' ? 0.58 : 0.48} />
                  )}
                  {config.eyeMakeup === 'glam_gold' && (
                    <ellipse cx={ex} cy={eyeY - 3} rx={12} ry={8} fill="#fbbf24" opacity="0.45" />
                  )}
                  {config.eyeMakeup === 'rose_tint' && (
                    <ellipse cx={ex} cy={eyeY - 2.5} rx={12} ry={8.2} fill="#fb7185" opacity="0.38" />
                  )}
                  {(config.eyeMakeup === 'pastel_lilac' || config.eyeMakeup === 'cut_crease') && (
                    <ellipse cx={ex} cy={eyeY - 2.5} rx={12} ry={8.2} fill={config.eyeMakeup === 'cut_crease' ? '#7c3aed' : '#c084fc'} opacity="0.44" />
                  )}
                  {/* Upper Eyelid Crease */}
                  <path
                    d={`M ${ex - ew + 1} ${eyeY - ehTop * 0.68} Q ${ex} ${eyeY - ehTop - 3.6} ${ex + ew - 1} ${eyeY - ehTop * 0.58}`}
                    stroke={skinDark}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.7"
                  />
                  {/* Almond Sclera */}
                  <path
                    d={`M ${ex - ew} ${eyeY + 0.5} Q ${ex} ${eyeY - ehTop} ${ex + ew} ${eyeY + 0.5} Q ${ex} ${eyeY + ehBot} ${ex - ew} ${eyeY + 0.5} Z`}
                    fill="#ffffff"
                  />
                  {/* Crisp Iris + Pupil + Catchlights */}
                  <circle cx={ex} cy={eyeY} r={irisR} fill={config.eyeColor} />
                  <circle
                    cx={ex}
                    cy={eyeY}
                    r={irisR}
                    fill="none"
                    stroke={shadeHexColor(config.eyeColor, -45)}
                    strokeWidth="0.9"
                  />
                  <circle cx={ex} cy={eyeY} r={irisR * 0.52} fill="#09090b" />
                  <circle cx={ex - 2.1} cy={eyeY - 2.0} r={1.85} fill="#ffffff" />
                  <circle cx={ex + 1.8} cy={eyeY + 1.7} r={0.85} fill="#ffffff" opacity="0.85" />
                  {config.eyeMakeup === 'glitter_tear' && (
                    <circle cx={ex + side * 6} cy={eyeY + 6.5} r={1.7} fill="#facc15" />
                  )}
                  {/* Dark Upper Lash Line */}
                  <path
                    d={`M ${ex - ew} ${eyeY + 0.6} Q ${ex} ${eyeY - ehTop - 0.5} ${ex + ew} ${eyeY + 0.6}`}
                    stroke={config.eyeMakeup === 'neon_liner' ? '#22d3ee' : '#18181b'}
                    strokeWidth={
                      config.eyeMakeup === 'winged' || config.eyeMakeup === 'neon_liner' || config.eyeMakeup === 'kohl_kajal'
                        ? 3.0
                        : config.eyeShape === 'doe'
                        ? 2.8
                        : 2.1
                    }
                    strokeLinecap="round"
                    fill="none"
                  />
                  {(config.eyeShape === 'doe' ||
                    config.eyeShape === 'upturned' ||
                    config.eyeMakeup === 'winged' ||
                    config.eyeMakeup === 'neon_liner' ||
                    config.eyeMakeup === 'cut_crease' ||
                    config.eyeMakeup === 'smoky') && (
                    <path
                      d={`M ${ex + side * (ew - 0.5)} ${eyeY} L ${ex + side * (ew + 4.5)} ${eyeY - 4}`}
                      stroke={config.eyeMakeup === 'neon_liner' ? '#22d3ee' : '#18181b'}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  )}
                  {/* Subtle Lower Eyelid Line */}
                  <path
                    d={`M ${ex - ew * 0.72} ${eyeY + ehBot * 0.58} Q ${ex} ${eyeY + ehBot * 0.96} ${ex + ew * 0.72} ${eyeY + ehBot * 0.58}`}
                    stroke={config.eyeMakeup === 'kohl_kajal' ? '#18181b' : skinMid}
                    strokeWidth={config.eyeMakeup === 'kohl_kajal' ? '1.8' : '1.1'}
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* SCULPTED CEL-SHADED BITMOJI NOSE */}
        <g>
          {/* Soft bridge shadow down left side */}
          {config.noseStyle !== 'button' && (
            <path
              d="M 99 81 L 96.5 99 Q 99 102 101 100 L 100.5 81 Z"
              fill={skinMid}
              opacity="0.45"
            />
          )}
          {/* Nasal tip shadow & highlight */}
          <ellipse
            cx={100}
            cy={config.noseStyle === 'upturned' ? 99.6 : 101.2}
            rx={config.noseStyle === 'wide' || config.noseStyle === 'broad' ? 6.8 : config.noseStyle === 'sharp' || config.noseStyle === 'delicate' ? 4.1 : 5.4}
            ry={3.1}
            fill={skinMid}
            opacity="0.42"
          />
          <ellipse cx={100} cy={99.2} rx={2.5} ry={1.4} fill={skinLight} opacity="0.65" />
          {/* Nostril shadow wings */}
          <path
            d={
              config.noseStyle === 'wide' || config.noseStyle === 'broad'
                ? 'M 93 101.5 Q 95 104.2 98.5 102.8 M 107 101.5 Q 105 104.2 101.5 102.8'
                : 'M 94.5 101 Q 96.5 103.8 99 102.5 M 105.5 101 Q 103.5 103.8 101 102.5'
            }
            stroke={skinDark}
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.8"
          />
        </g>

        {/* EXPRESSIVE BITMOJI MOUTH + CHIN CREASE */}
        <g>
          {(effectiveMouth === 'smile' || effectiveMouth === 'wide_smile' || effectiveMouth === 'grin' || effectiveMouth === 'laugh' || effectiveMouth === 'tongue') && (
            <g>
              {/* Open Mouth Interior */}
              <path
                d={`M ${cx - (effectiveMouth === 'wide_smile' ? 17.5 : 14.5)} ${mouthY - 2} Q ${cx} ${mouthY + 1} ${cx + (effectiveMouth === 'wide_smile' ? 17.5 : 14.5)} ${mouthY - 2} C ${cx + (effectiveMouth === 'wide_smile' ? 15 : 13)} ${mouthY + 11.5}, ${cx - (effectiveMouth === 'wide_smile' ? 15 : 13)} ${mouthY + 11.5}, ${cx - (effectiveMouth === 'wide_smile' ? 17.5 : 14.5)} ${mouthY - 2} Z`}
                fill="#7f1d1d"
              />
              {/* Crisp Upper Teeth Row */}
              <path
                d={`M ${cx - 12} ${mouthY - 1.5} Q ${cx} ${mouthY + 0.6} ${cx + 12} ${mouthY - 1.5} L ${cx + 11} ${mouthY + 3.2} Q ${cx} ${mouthY + 4.4} ${cx - 11} ${mouthY + 3.2} Z`}
                fill="#ffffff"
              />
              {/* Warm Tongue */}
              {effectiveMouth === 'tongue' ? (
                <path
                  d={`M ${cx - 7.5} ${mouthY + 4} Q ${cx} ${mouthY + 2} ${cx + 7.5} ${mouthY + 4} C ${cx + 7.5} ${mouthY + 16}, ${cx - 7.5} ${mouthY + 16}, ${cx - 7.5} ${mouthY + 4} Z`}
                  fill="#fb7185"
                  stroke="#e11d48"
                  strokeWidth="0.9"
                />
              ) : (
                <path
                  d={`M ${cx - 7.5} ${mouthY + 5.4} Q ${cx} ${mouthY + 3.2} ${cx + 7.5} ${mouthY + 5.4} Q ${cx} ${mouthY + 8.8} ${cx - 7.5} ${mouthY + 5.4} Z`}
                  fill="#fb7185"
                />
              )}
              {/* Lower Lip Highlight */}
              {effectiveMouth !== 'tongue' && (
                <path
                  d={`M ${cx - 12.5} ${mouthY + 4.6} Q ${cx} ${mouthY + 12.2} ${cx + 12.5} ${mouthY + 4.6} Q ${cx} ${mouthY + 8.5} ${cx - 12.5} ${mouthY + 4.6} Z`}
                  fill={config.lipColor}
                  opacity="0.88"
                />
              )}
              {/* Smile Corner Dimples */}
              <path
                d={`M ${cx - 15.5} ${mouthY - 3.5} Q ${cx - 14} ${mouthY - 1} ${cx - 16} ${mouthY + 0.5} M ${cx + 15.5} ${mouthY - 3.5} Q ${cx + 14} ${mouthY - 1} ${cx + 16} ${mouthY + 0.5}`}
                stroke={skinDark}
                strokeWidth="1.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.55"
              />
            </g>
          )}
          {effectiveMouth === 'vamp_fangs' && (
            <g>
              <path
                d={`M ${cx - 13} ${mouthY - 1} Q ${cx} ${mouthY + 1} ${cx + 13} ${mouthY - 1} C ${cx + 11} ${mouthY + 10}, ${cx - 11} ${mouthY + 10}, ${cx - 13} ${mouthY - 1} Z`}
                fill="#7f1d1d"
                stroke={config.lipColor}
                strokeWidth="1.6"
              />
              <path d={`M ${cx - 9} ${mouthY} L ${cx - 6.5} ${mouthY + 6.5} L ${cx - 4} ${mouthY} M ${cx + 4} ${mouthY} L ${cx + 6.5} ${mouthY + 6.5} L ${cx + 9} ${mouthY}`} fill="#ffffff" />
            </g>
          )}
          {(effectiveMouth === 'o' || effectiveMouth === 'whistle') && (
            <ellipse cx={cx} cy={mouthY + 2} rx={effectiveMouth === 'whistle' ? 4 : 5.5} ry={effectiveMouth === 'whistle' ? 5 : 7.2} fill="#7f1d1d" stroke={config.lipColor} strokeWidth="2.2" />
          )}
          {effectiveMouth === 'kiss' && (
            <g>
              <circle cx={cx} cy={mouthY + 1} r={6.5} fill={config.lipColor} />
              <ellipse cx={cx} cy={mouthY + 1.5} rx={2.5} ry={2.2} fill="#7f1d1d" />
            </g>
          )}
          {effectiveMouth === 'smirk' && (
            <path
              d={`M ${cx - 9} ${mouthY + 2} Q ${cx + 4} ${mouthY + 4.5} ${cx + 13.5} ${mouthY - 3}`}
              stroke={lipDark}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          )}
          {effectiveMouth === 'full' && (
            <g>
              <path
                d={`M ${cx - 12} ${mouthY} Q ${cx - 4.5} ${mouthY - 4.5} ${cx} ${mouthY - 1.8} Q ${cx + 4.5} ${mouthY - 4.5} ${cx + 12} ${mouthY} Q ${cx} ${mouthY + 9.5} ${cx - 12} ${mouthY} Z`}
                fill={config.lipColor}
              />
              <path
                d={`M ${cx - 11} ${mouthY} Q ${cx} ${mouthY + 2.4} ${cx + 11} ${mouthY}`}
                stroke={lipDark}
                strokeWidth="1.3"
                fill="none"
              />
            </g>
          )}
          {effectiveMouth === 'pout' && (
            <g>
              <path
                d={`M ${cx - 9} ${mouthY} Q ${cx - 3.5} ${mouthY - 4} ${cx} ${mouthY - 1.5} Q ${cx + 3.5} ${mouthY - 4} ${cx + 9} ${mouthY} Q ${cx} ${mouthY + 7.5} ${cx - 9} ${mouthY} Z`}
                fill={config.lipColor}
              />
            </g>
          )}
          {(effectiveMouth === 'chill' || effectiveMouth === 'cat' || effectiveMouth === 'cat_mouth') && (
            <path
              d={
                effectiveMouth === 'cat' || effectiveMouth === 'cat_mouth'
                  ? `M ${cx - 10} ${mouthY + 1} Q ${cx - 5} ${mouthY + 5} ${cx} ${mouthY + 1} Q ${cx + 5} ${mouthY + 5} ${cx + 10} ${mouthY + 1}`
                  : `M ${cx - 10} ${mouthY + 1} Q ${cx} ${mouthY + 3.2} ${cx + 10} ${mouthY + 1}`
              }
              stroke={lipDark}
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            />
          )}
          {/* Subtle Chin Crease Arc */}
          <path
            d={`M ${cx - 5.5} ${mouthY + 13} Q ${cx} ${mouthY + 15.2} ${cx + 5.5} ${mouthY + 13}`}
            stroke={skinMid}
            strokeWidth="1.25"
            strokeLinecap="round"
            fill="none"
            opacity="0.65"
          />
        </g>

        {/* LAYERED BITMOJI HAIR (Dynamic Tousled Tufts & Sideburns Framing Face Cleanly) */}
        {config.hairStyle === 'turban' ? (
          <g>
            <ellipse cx={100} cy={46} rx={42} ry={25} fill={config.outfitColor} />
            <path d="M 62 56 Q 100 38 138 56" fill="none" stroke={outfitDark} strokeWidth="5" />
            <path d="M 66 44 Q 100 30 134 44" fill="none" stroke={outfitLight} strokeWidth="2.6" />
            <circle cx={100} cy={41} r={3.6} fill="#fbbf24" />
          </g>
        ) : config.hairStyle === 'hijab' ? (
          <path
            d="M 55 86 C 55 34, 145 34, 145 86 C 138 50, 62 50, 55 86 Z"
            fill={config.outfitColor}
            stroke={outfitDark}
            strokeWidth="2.5"
          />
        ) : config.hairStyle === 'curly' ? (
          <g fill={`url(#${hairGradId})`}>
            <circle cx={72} cy={46} r={17} />
            <circle cx={90} cy={35} r={19} />
            <circle cx={112} cy={36} r={18} />
            <circle cx={129} cy={48} r={16} />
            <circle cx={63} cy={64} r={12} />
            <circle cx={137} cy={64} r={12} />
            <path d="M 66 64 Q 100 48 134 64 L 132 52 Q 100 36 68 52 Z" fill={hairDark} opacity="0.45" />
          </g>
        ) : config.hairStyle === 'afro' ? (
          <g fill={`url(#${hairGradId})`}>
            <circle cx={63} cy={52} r={22} />
            <circle cx={84} cy={35} r={23} />
            <circle cx={114} cy={34} r={23} />
            <circle cx={137} cy={52} r={22} />
            <circle cx={53} cy={72} r={17} />
            <circle cx={147} cy={72} r={17} />
            <path d="M 65 62 Q 100 44 135 62 L 132 48 Q 100 32 68 48 Z" fill={hairDark} opacity="0.45" />
          </g>
        ) : config.hairStyle === 'spiky' ? (
          <g>
            <path
              d="M 63 72 L 56 48 L 69 52 L 66 31 L 84 41 L 96 22 L 109 39 L 127 26 L 126 48 L 143 44 L 137 72 Q 100 54 63 72 Z"
              fill={`url(#${hairGradId})`}
            />
          </g>
        ) : config.hairStyle === 'mohawk' ? (
          <g>
            <path
              d="M 65 76 C 65 44, 135 44, 135 76 C 122 60, 78 60, 65 76 Z"
              fill={hairDark}
              opacity="0.42"
            />
            <path
              d="M 86 64 L 83 34 L 91 37 L 100 13 L 109 37 L 117 34 L 114 64 Q 100 56 86 64 Z"
              fill={`url(#${hairGradId})`}
            />
          </g>
        ) : config.hairStyle === 'pompadour' || config.hairStyle === 'messy_quiff' ? (
          <g>
            <path
              d="M 64 78 C 58 44, 80 22, 114 24 C 134 25, 140 46, 136 78 C 122 54, 82 54, 64 78 Z"
              fill={`url(#${hairGradId})`}
            />
            <path
              d="M 80 42 Q 104 28 124 44"
              stroke={hairHighlight}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ) : config.hairStyle === 'undercut' ? (
          <g>
            <path
              d="M 65 76 C 65 46, 135 46, 135 76 L 132 58 Q 100 44 68 58 Z"
              fill={hairDark}
              opacity="0.58"
            />
            <path
              d="M 67 62 C 66 28, 104 19, 129 31 C 135 38, 135 52, 133 62 C 118 48, 82 48, 67 62 Z"
              fill={`url(#${hairGradId})`}
            />
            <path
              d="M 78 39 Q 102 27 124 41"
              stroke={hairHighlight}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
              opacity="0.7"
            />
          </g>
        ) : config.hairStyle === 'side_part' ? (
          <g>
            <path
              d="M 64 80 C 62 42, 82 28, 108 30 C 132 32, 140 50, 136 80 C 132 66, 124 55, 112 49 C 96 58, 77 62, 64 80 Z"
              fill={`url(#${hairGradId})`}
            />
            <path d="M 84 34 L 78 52" stroke={skinLight} strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
          </g>
        ) : config.hairStyle === 'curtain' ? (
          <g>
            <path
              d="M 62 82 C 58 44, 80 30, 100 30 C 120 30, 142 44, 138 82 C 134 62, 118 52, 100 46 C 82 52, 66 62, 62 82 Z"
              fill={`url(#${hairGradId})`}
            />
            <path
              d="M 100 44 C 86 58, 76 74, 66 86 M 100 44 C 114 58, 124 74, 134 86"
              stroke={hairDark}
              strokeWidth="2"
              fill="none"
              opacity="0.45"
            />
          </g>
        ) : config.hairStyle === 'wolf_cut' || config.hairStyle === 'shoulder_shag' ? (
          <g>
            <path
              d="M 62 94 L 56 72 L 60 58 L 57 44 L 72 34 C 90 24, 116 24, 134 36 L 143 44 L 140 58 L 144 72 L 138 94 C 133 82, 128 69, 120 62 L 114 69 L 105 58 L 98 69 L 91 58 L 83 68 L 76 62 C 70 70, 66 82, 62 94 Z"
              fill={`url(#${hairGradId})`}
            />
            <path d="M 70 61 Q 100 53 130 61" stroke={hairDark} strokeWidth="2.2" fill="none" opacity="0.35" />
          </g>
        ) : config.hairStyle === 'mullet' ? (
          <g>
            <path
              d="M 65 76 L 62 56 L 60 44 C 76 28, 124 28, 140 44 L 138 56 L 135 76 C 128 62, 118 57, 106 64 L 100 57 L 89 65 L 80 57 L 69 65 Z"
              fill={`url(#${hairGradId})`}
            />
          </g>
        ) : config.hairStyle === 'dreads' ? (
          <g>
            <path
              d="M 64 82 C 62 46, 80 30, 100 30 C 120 30, 138 46, 136 82 C 130 64, 118 54, 100 54 C 82 54, 70 64, 64 82 Z"
              fill={`url(#${hairGradId})`}
            />
            {[-28, -14, 0, 14, 28].map((dx, i) => (
              <rect
                key={i}
                x={100 + dx - 4}
                y={33 + Math.abs(dx) * 0.25}
                width={8}
                height={24}
                rx={4}
                fill={i % 2 === 0 ? config.hairColor : hairDark}
              />
            ))}
          </g>
        ) : config.hairStyle === 'pixie' ? (
          <path
            d="M 64 78 C 60 42, 82 28, 106 30 C 128 32, 139 48, 136 78 C 130 62, 118 50, 96 54 L 86 62 L 82 56 L 71 66 Z"
            fill={`url(#${hairGradId})`}
          />
        ) : config.hairStyle === 'bangs_long' ? (
          <g>
            <path
              d="M 64 84 C 60 40, 80 28, 100 28 C 120 28, 140 40, 136 84 L 130 63 L 70 63 Z"
              fill={`url(#${hairGradId})`}
            />
            <path
              d="M 80 63 L 81 55 M 94 63 L 94 54 M 108 63 L 108 54 M 120 63 L 119 55"
              stroke={hairDark}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>
        ) : config.hairStyle === 'fade' || config.hairStyle === 'low_fade' ? (
          <g>
            <path
              d="M 65 78 L 65 56 C 68 35, 132 35, 135 56 L 135 78 L 131 62 L 69 62 Z"
              fill={hairDark}
              opacity="0.62"
            />
            <path
              d="M 67 60 C 68 33, 132 33, 133 60 C 124 53, 114 52, 105 57 L 96 51 L 84 57 L 74 52 Z"
              fill={`url(#${hairGradId})`}
            />
          </g>
        ) : config.hairStyle === 'buzz' ? (
          <path
            d="M 65 76 C 65 44, 135 44, 135 76 C 122 59, 78 59, 65 76 Z"
            fill={`url(#${hairGradId})`}
            opacity="0.82"
          />
        ) : (
          <g>
            {(config.hairStyle === 'bun' || config.hairStyle === 'half_up') && (
              <>
                <circle cx={100} cy={27} r={config.hairStyle === 'half_up' ? 14.5 : 17} fill={hairDark} />
                {config.hairStyle === 'half_up' && (
                  <ellipse cx={100} cy={36} rx={11} ry={3} fill={config.outfitColor} />
                )}
              </>
            )}
            {config.hairStyle === 'twin_buns' && (
              <>
                <circle cx={68} cy={35} r={14} fill={hairDark} />
                <circle cx={132} cy={35} r={14} fill={hairDark} />
              </>
            )}
            {/* Rich Tousled Bitmoji Crown + Sideburns + Bang Locks */}
            <path
              d="M 64 82 L 60 66 L 55 62 L 60 53 L 57 45 L 67 42 C 74 26, 118 22, 136 38 L 145 36 L 140 46 L 144 54 L 139 62 L 136 82 C 132 72, 128 64, 121 59 L 114 67 L 111 58 L 96 68 L 97 59 L 80 68 L 83 59 L 69 66 Z"
              fill={`url(#${hairGradId})`}
            />
            {/* Soft Inner Shadow Fringe */}
            <path
              d="M 68 62 Q 100 54 132 62"
              stroke={hairDark}
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.35"
            />
            {/* Optional Highlight Gloss */}
            {config.hairHighlight !== 'none' && (
              <path
                d="M 78 40 Q 102 31 124 41"
                stroke={hairHighlight}
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.85"
              />
            )}
          </g>
        )}

        {/* STYLISH BITMOJI GLASSES & SHADES */}
        {config.eyewear !== 'none' && (
          <g>
            {config.eyewear === 'visor' || config.eyewear === 'cyber_goggles' ? (
              <rect
                x={64}
                y={75}
                width={72}
                height={20}
                rx={7}
                fill="rgba(34, 211, 238, 0.36)"
                stroke="#22d3ee"
                strokeWidth="3"
              />
            ) : config.eyewear === 'monocle' ? (
              <g>
                <circle
                  cx={cx + eyeOffset}
                  cy={eyeY + 1}
                  r={14}
                  fill="rgba(255,255,255,0.1)"
                  stroke="#fbbf24"
                  strokeWidth="3.2"
                />
                <path
                  d={`M ${cx + eyeOffset + 14} ${eyeY + 4} Q ${cx + eyeOffset + 17} ${eyeY + 28} ${cx + eyeOffset + 12} ${eyeY + 55}`}
                  stroke="#fbbf24"
                  strokeWidth="1.8"
                  fill="none"
                />
              </g>
            ) : config.eyewear === 'heart_shades' ? (
              <g>
                <line x1={60} y1={81} x2={69} y2={82} stroke="#f43f5e" strokeWidth="3.2" strokeLinecap="round" />
                <line x1={131} y1={82} x2={140} y2={81} stroke="#f43f5e" strokeWidth="3.2" strokeLinecap="round" />
                {([-1, 1] as const).map((side) => {
                  const ex = cx + side * eyeOffset;
                  return (
                    <path
                      key={side}
                      d={`M ${ex} ${eyeY + 13} C ${ex - 16} ${eyeY + 2}, ${ex - 10} ${eyeY - 12}, ${ex} ${eyeY - 4} C ${ex + 10} ${eyeY - 12}, ${ex + 16} ${eyeY + 2}, ${ex} ${eyeY + 13} Z`}
                      fill="rgba(225, 29, 72, 0.85)"
                      stroke="#fb7185"
                      strokeWidth="2.5"
                    />
                  );
                })}
                <line x1={cx - 6} y1={eyeY - 2} x2={cx + 6} y2={eyeY - 2} stroke="#fb7185" strokeWidth="3" />
              </g>
            ) : config.eyewear === 'cat_eye' ? (
              <g>
                <line x1={59} y1={79} x2={68} y2={81} stroke="#18181b" strokeWidth="3.2" strokeLinecap="round" />
                <line x1={132} y1={81} x2={141} y2={79} stroke="#18181b" strokeWidth="3.2" strokeLinecap="round" />
                <path
                  d={`M ${cx - 35} ${eyeY - 11} L ${cx - 4} ${eyeY - 5} L ${cx - 6} ${eyeY + 11} Q ${cx - 22} ${eyeY + 13} ${cx - 32} ${eyeY + 3} Z`}
                  fill="rgba(12,12,16,0.9)"
                  stroke="#18181b"
                  strokeWidth="3.2"
                />
                <path
                  d={`M ${cx + 35} ${eyeY - 11} L ${cx + 4} ${eyeY - 5} L ${cx + 6} ${eyeY + 11} Q ${cx + 22} ${eyeY + 13} ${cx + 32} ${eyeY + 3} Z`}
                  fill="rgba(12,12,16,0.9)"
                  stroke="#18181b"
                  strokeWidth="3.2"
                />
                <line x1={cx - 5} y1={eyeY - 4} x2={cx + 5} y2={eyeY - 4} stroke="#18181b" strokeWidth="3" />
              </g>
            ) : (
              <>
                {/* Temple Arms Behind Frames */}
                <line
                  x1={60}
                  y1={81}
                  x2={69}
                  y2={82}
                  stroke={config.eyewear === 'aviator' || config.eyewear === 'tinted_amber' ? '#fbbf24' : config.eyewear === 'rimless' ? '#d4d4d8' : '#18181b'}
                  strokeWidth={config.eyewear === 'rimless' ? '1.8' : '3.2'}
                  strokeLinecap="round"
                />
                <line
                  x1={131}
                  y1={82}
                  x2={140}
                  y2={81}
                  stroke={config.eyewear === 'aviator' || config.eyewear === 'tinted_amber' ? '#fbbf24' : config.eyewear === 'rimless' ? '#d4d4d8' : '#18181b'}
                  strokeWidth={config.eyewear === 'rimless' ? '1.8' : '3.2'}
                  strokeLinecap="round"
                />
                {([-1, 1] as const).map((side) => {
                  const ex = cx + side * eyeOffset;
                  const fill =
                    config.eyewear === 'tinted_amber'
                      ? 'rgba(245, 158, 11, 0.42)'
                      : config.eyewear === 'shades' || config.eyewear === 'aviator' || config.eyewear === 'wayfarer'
                      ? 'rgba(12, 12, 16, 0.92)'
                      : 'rgba(255, 255, 255, 0.08)';
                  const stroke =
                    config.eyewear === 'aviator' || config.eyewear === 'tinted_amber'
                      ? '#fbbf24'
                      : config.eyewear === 'rimless'
                      ? '#d4d4d8'
                      : '#18181b';
                  const sw = config.eyewear === 'rimless' ? '1.6' : '3.4';
                  return config.eyewear === 'round_specs' ? (
                    <g key={side}>
                      <circle cx={ex} cy={eyeY + 1} r={13.5} fill={fill} stroke={stroke} strokeWidth={sw} />
                      <path d={`M ${ex - 7} ${eyeY - 6} L ${ex - 2} ${eyeY - 1}`} stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" opacity="0.35" />
                    </g>
                  ) : (
                    <g key={side}>
                      <rect
                        x={ex - 15}
                        y={eyeY - 11}
                        width={30}
                        height={23}
                        rx={config.eyewear === 'aviator' ? 9 : 7.5}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={sw}
                      />
                      <path d={`M ${ex - 9} ${eyeY - 6} L ${ex - 3} ${eyeY + 2}`} stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.28" />
                    </g>
                  );
                })}
                {/* Bridge */}
                <path
                  d={`M ${cx - 3.8} ${eyeY - 3.5} Q ${cx} ${eyeY - 5.5} ${cx + 3.8} ${eyeY - 3.5}`}
                  stroke={config.eyewear === 'aviator' || config.eyewear === 'tinted_amber' ? '#fbbf24' : config.eyewear === 'rimless' ? '#d4d4d8' : '#18181b'}
                  strokeWidth={config.eyewear === 'rimless' ? '1.8' : '3.6'}
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            )}
          </g>
        )}

        {/* HEADWEAR & ACCESSORIES */}
        {config.accessory === 'headphones' && (
          <g>
            <path d="M 60 88 A 40 42 0 0 1 140 88" stroke="#e879f9" strokeWidth="6.5" fill="none" />
            <rect x={54} y={78} width={11} height={24} rx={5} fill="#c026d3" />
            <rect x={135} y={78} width={11} height={24} rx={5} fill="#c026d3" />
          </g>
        )}
        {(config.accessory === 'beanie' || config.accessory === 'beret') && (
          <g>
            <path d="M 61 62 A 39 28 0 0 1 139 62 Z" fill={config.accessory === 'beret' ? '#be123c' : '#f43f5e'} />
            {config.accessory === 'beanie' && <rect x={59} y={56} width={82} height={12} rx={6} fill="#be123c" />}
          </g>
        )}
        {(config.accessory === 'cap' || config.accessory === 'bucket_hat' || config.accessory === 'cowboy') && (
          <g>
            <path
              d="M 61 60 A 39 24 0 0 1 139 60 Z"
              fill={config.accessory === 'cowboy' ? '#78350f' : config.accessory === 'bucket_hat' ? '#0ea5e9' : '#2563eb'}
            />
            <rect
              x={config.accessory === 'cap' ? 60 : 48}
              y={55}
              width={config.accessory === 'cap' ? 88 : 104}
              height={8.5}
              rx={4}
              fill={config.accessory === 'cowboy' ? '#451a03' : config.accessory === 'bucket_hat' ? '#0284c7' : '#1d4ed8'}
            />
          </g>
        )}
        {(config.accessory === 'bandana' || config.accessory === 'headband') && (
          <g>
            <path
              d="M 63 59 Q 100 50 137 59 L 136 69 Q 100 60 64 69 Z"
              fill={config.accessory === 'headband' ? '#f43f5e' : config.outfitColor}
              stroke={outfitDark}
              strokeWidth="1.5"
            />
            {config.accessory === 'bandana' && (
              <path d="M 135 64 L 149 71 L 143 79 Z" fill={outfitDark} />
            )}
          </g>
        )}
        {config.accessory === 'cat_ears' && (
          <g>
            <path d="M 65 55 L 70 25 L 88 45 Z" fill="#f472b6" stroke="#db2777" strokeWidth="2" strokeLinejoin="round" />
            <path d="M 135 55 L 130 25 L 112 45 Z" fill="#f472b6" stroke="#db2777" strokeWidth="2" strokeLinejoin="round" />
            <path d="M 70 50 L 72 33 L 83 45 Z" fill="#fbcfe8" />
            <path d="M 130 50 L 128 33 L 117 45 Z" fill="#fbcfe8" />
          </g>
        )}
        {config.accessory === 'devil_horns' && (
          <g fill="#dc2626" stroke="#991b1b" strokeWidth="1.4">
            <path d="M 73 48 Q 66 26 78 16 Q 82 32 85 45 Z" />
            <path d="M 127 48 Q 134 26 122 16 Q 118 32 115 45 Z" />
          </g>
        )}
        {config.accessory === 'tiara' && (
          <g>
            <path
              d="M 74 44 L 84 30 L 94 38 L 100 21 L 106 38 L 116 30 L 126 44 Z"
              fill="#e2e8f0"
              stroke="#94a3b8"
              strokeWidth="1.4"
            />
            <circle cx={100} cy={31} r={2.8} fill="#38bdf8" />
          </g>
        )}
        {config.accessory === 'flower' && (
          <g transform="translate(131 64)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <circle
                key={deg}
                cx={Math.cos((deg * Math.PI) / 180) * 4.8}
                cy={Math.sin((deg * Math.PI) / 180) * 4.8}
                r={3.5}
                fill="#f472b6"
              />
            ))}
            <circle cx={0} cy={0} r={2.8} fill="#fde047" />
          </g>
        )}
        {config.accessory === 'crown' && (
          <path
            d="M 76 41 L 73 20 L 90 31 L 100 15 L 110 31 L 127 20 L 124 41 Z"
            fill="#facc15"
            stroke="#ca8a04"
            strokeWidth="1.5"
          />
        )}

        {/* SNAPCHAT-STYLE EXPRESSIVE POSE ARMS, HANDS & PROPS */}
        {zoomMode !== 'face' && activePose !== 'chill' && (
          <g>
            {activePose === 'wave' && (
              <g className={animatedMotion ? 'animate-avatar-arm-wave' : undefined} style={{ transformOrigin: '160px 180px' }}>
                <path
                  d="M 152 178 Q 170 154 166 132"
                  stroke={sleeveColor}
                  strokeWidth="17"
                  strokeLinecap="round"
                  fill="none"
                />
                <g transform="translate(166 122) rotate(12)">
                  <ellipse cx="0" cy="0" rx="10" ry="11" fill={config.skinTone} stroke={skinDark} strokeWidth="1.4" />
                  <rect x="-8" y="-19" width="3.8" height="12" rx="1.9" fill={config.skinTone} stroke={skinDark} strokeWidth="0.9" />
                  <rect x="-3" y="-22" width="3.8" height="14" rx="1.9" fill={config.skinTone} stroke={skinDark} strokeWidth="0.9" />
                  <rect x="2" y="-21" width="3.8" height="13" rx="1.9" fill={config.skinTone} stroke={skinDark} strokeWidth="0.9" />
                  <rect x="6.5" y="-17" width="3.4" height="10" rx="1.7" fill={config.skinTone} stroke={skinDark} strokeWidth="0.9" />
                  <rect x="-13" y="-6" width="8" height="4" rx="2" transform="rotate(-32 -10 -4)" fill={config.skinTone} stroke={skinDark} strokeWidth="0.9" />
                </g>
              </g>
            )}

            {activePose === 'peace' && (
              <g>
                <path d="M 148 182 Q 162 158 150 138" stroke={sleeveColor} strokeWidth="16" strokeLinecap="round" fill="none" />
                <g transform="translate(148 130)">
                  <rect x="-6.5" y="-22" width="4.4" height="17" rx="2.2" transform="rotate(-14 -4 -10)" fill={config.skinTone} stroke={skinDark} strokeWidth="1" />
                  <rect x="2" y="-22" width="4.4" height="17" rx="2.2" transform="rotate(14 4 -10)" fill={config.skinTone} stroke={skinDark} strokeWidth="1" />
                  <ellipse cx="0" cy="0" rx="9.5" ry="9" fill={config.skinTone} stroke={skinDark} strokeWidth="1.3" />
                </g>
              </g>
            )}

            {activePose === 'thumbs_up' && (
              <g>
                <path d="M 146 188 Q 160 172 152 152" stroke={sleeveColor} strokeWidth="16" strokeLinecap="round" fill="none" />
                <g transform="translate(150 144)">
                  <rect x="-6" y="-20" width="5.5" height="16" rx="2.7" transform="rotate(-10 -3 -10)" fill={config.skinTone} stroke={skinDark} strokeWidth="1.1" />
                  <rect x="-8" y="-6" width="16" height="15" rx="6" fill={config.skinTone} stroke={skinDark} strokeWidth="1.3" />
                </g>
              </g>
            )}

            {activePose === 'heart_hands' && (
              <g>
                <path d="M 48 186 Q 68 164 85 156" stroke={sleeveColor} strokeWidth="15" strokeLinecap="round" fill="none" />
                <path d="M 152 186 Q 132 164 115 156" stroke={sleeveColor} strokeWidth="15" strokeLinecap="round" fill="none" />
                <circle cx="87" cy="155" r="7.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
                <circle cx="113" cy="155" r="7.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
                <path
                  d="M 100 155 C 88 144, 88 130, 100 137 C 112 130, 112 144, 100 155 Z"
                  fill="#f43f5e"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {activePose === 'shrug' && (
              <g>
                <path d="M 40 190 Q 30 166 36 148" stroke={sleeveColor} strokeWidth="15" strokeLinecap="round" fill="none" />
                <path d="M 160 190 Q 170 166 164 148" stroke={sleeveColor} strokeWidth="15" strokeLinecap="round" fill="none" />
                <ellipse cx="36" cy="144" rx="11" ry="6.5" transform="rotate(-14 36 144)" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
                <ellipse cx="164" cy="144" rx="11" ry="6.5" transform="rotate(14 164 144)" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
              </g>
            )}

            {activePose === 'flex' && (
              <g>
                <path d="M 38 184 Q 20 174 26 144" stroke={sleeveColor} strokeWidth="17" strokeLinecap="round" fill="none" />
                <path d="M 162 184 Q 180 174 174 144" stroke={sleeveColor} strokeWidth="17" strokeLinecap="round" fill="none" />
                <circle cx="29" cy="138" r="9.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.3" />
                <circle cx="171" cy="138" r="9.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.3" />
              </g>
            )}

            {activePose === 'think' && (
              <g>
                <path d="M 142 192 Q 134 160 112 138" stroke={sleeveColor} strokeWidth="15" strokeLinecap="round" fill="none" />
                <g transform="translate(107 134)">
                  <ellipse cx="0" cy="0" rx="8.5" ry="7.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
                  <rect x="-5" y="-12" width="4" height="10" rx="2" transform="rotate(-24 -3 -7)" fill={config.skinTone} stroke={skinDark} strokeWidth="0.9" />
                </g>
              </g>
            )}

            {activePose === 'selfie' && (
              <g>
                <path d="M 152 186 Q 166 164 156 142" stroke={sleeveColor} strokeWidth="15.5" strokeLinecap="round" fill="none" />
                <g transform="translate(155 128) rotate(10)">
                  <rect x="-11" y="-21" width="22" height="38" rx="4.5" fill="#18181b" stroke="#64748b" strokeWidth="1.4" />
                  <rect x="-8" y="-17" width="16" height="30" rx="2.5" fill="#38bdf8" opacity="0.88" />
                  <circle cx="-4" cy="-12" r="2.2" fill="#09090b" />
                  <circle cx="-4" cy="-7" r="2.2" fill="#09090b" />
                  <ellipse cx="0" cy="8" rx="9" ry="7.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
                </g>
              </g>
            )}

            {activePose === 'party' && (
              <g>
                <path d="M 42 182 Q 26 150 34 118" stroke={sleeveColor} strokeWidth="15.5" strokeLinecap="round" fill="none" />
                <path d="M 158 182 Q 174 150 166 118" stroke={sleeveColor} strokeWidth="15.5" strokeLinecap="round" fill="none" />
                {([34, 166] as const).map((hx) => (
                  <g key={hx} transform={`translate(${hx} 112)`}>
                    <ellipse cx="0" cy="0" rx="9" ry="9.5" fill={config.skinTone} stroke={skinDark} strokeWidth="1.2" />
                    <rect x="-6" y="-15" width="3.4" height="10" rx="1.7" fill={config.skinTone} />
                    <rect x="-1.5" y="-17" width="3.4" height="12" rx="1.7" fill={config.skinTone} />
                    <rect x="3" y="-15" width="3.4" height="10" rx="1.7" fill={config.skinTone} />
                  </g>
                ))}
              </g>
            )}
          </g>
        )}
      </g>
    </svg>
  );
}
