import React from 'react';

interface FestiveOrnamentIconProps {
  variant: number;
  className?: string;
}

export const FestiveOrnamentIcon: React.FC<FestiveOrnamentIconProps> = ({
  variant,
  className = 'h-11 w-11',
}) => {
  const idx = Math.abs(variant) % 9;

  return (
    <svg viewBox="0 0 64 68" className={className} aria-hidden="true">
      {/* حلقة التعليق الذهبية */}
      <circle cx="32" cy="7" r="4.5" fill="none" stroke="#F5C953" strokeWidth="2.6" />
      <rect x="28" y="10" width="8" height="4" rx="1.5" fill="#D99B26" />

      {idx === 0 && (
        /* رجل الثلج */
        <g>
          <circle cx="32" cy="46" r="14" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="32" cy="29" r="10.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="24" y="14" width="16" height="9" rx="2" fill="#1E293B" />
          <rect x="20" y="21" width="24" height="3.5" rx="1.5" fill="#0F172A" />
          <rect x="24" y="19" width="16" height="2.2" fill="#E11D48" />
          <circle cx="28.5" cy="27.5" r="1.4" fill="#0F172A" />
          <circle cx="35.5" cy="27.5" r="1.4" fill="#0F172A" />
          <polygon points="32,29 38,31 32,32.5" fill="#F97316" />
          <path d="M23 36 Q32 40 41 36" stroke="#E11D48" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <circle cx="32" cy="44" r="1.5" fill="#1E293B" />
          <circle cx="32" cy="50" r="1.5" fill="#1E293B" />
        </g>
      )}

      {idx === 1 && (
        /* غزال الرنة */
        <g>
          <path d="M21 23 L16 14 M19 18 L23 16" stroke="#78350F" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M43 23 L48 14 M45 18 L41 16" stroke="#78350F" strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="20" cy="28" rx="4.5" ry="3" fill="#B45309" />
          <ellipse cx="44" cy="28" rx="4.5" ry="3" fill="#B45309" />
          <circle cx="32" cy="36" r="14.5" fill="#C27838" stroke="#92400E" strokeWidth="1.5" />
          <ellipse cx="32" cy="41" rx="8.5" ry="6" fill="#FDE68A" />
          <circle cx="27" cy="33" r="1.8" fill="#0F172A" />
          <circle cx="37" cy="33" r="1.8" fill="#0F172A" />
          <circle cx="32" cy="39" r="3.4" fill="#E11D48" />
          <path d="M29 43 Q32 46 35 43" stroke="#78350F" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      )}

      {idx === 2 && (
        /* عصا الحلوى */
        <g>
          <path
            d="M39 27 C39 17 24 17 24 27 L24 54 C24 57 30 57 30 54 L30 28 C30 24 33 24 33 28 L33 32 C33 35 39 35 39 32 Z"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.2"
          />
          <path d="M24 32 L30 28 M24 40 L30 36 M24 48 L30 44 M25 22 L31 19 M34 21 L39 26" stroke="#E11D48" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="28" cy="35" r="4" fill="#F5C953" />
          <path d="M22 32 L28 35 L22 38 Z M34 32 L28 35 L34 38 Z" fill="#D97706" />
        </g>
      )}

      {idx === 3 && (
        /* البطريق */
        <g>
          <ellipse cx="32" cy="40" rx="14" ry="17" fill="#1E293B" />
          <ellipse cx="32" cy="43" rx="9.5" ry="12" fill="#F8FAFC" />
          <circle cx="27.5" cy="31" r="1.7" fill="#FFFFFF" />
          <circle cx="27.5" cy="31" r="0.9" fill="#0F172A" />
          <circle cx="36.5" cy="31" r="1.7" fill="#FFFFFF" />
          <circle cx="36.5" cy="31" r="0.9" fill="#0F172A" />
          <polygon points="29,34 35,34 32,38" fill="#F59E0B" />
          <path d="M21 39 Q32 43 43 39" stroke="#10B981" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <ellipse cx="26" cy="56" rx="4" ry="2.2" fill="#F59E0B" />
          <ellipse cx="38" cy="56" rx="4" ry="2.2" fill="#F59E0B" />
        </g>
      )}

      {idx === 4 && (
        /* قفاز الشتاء الأحمر */
        <g>
          <rect x="20" y="16" width="22" height="7" rx="3" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
          <path
            d="M21 23 L41 23 L41 37 L47 33 C50 31 53 35 50 38 L41 46 C41 55 21 55 21 46 Z"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="1.4"
          />
          <path d="M31 32 L31 44 M25 38 L37 38 M27 34 L35 42 M35 34 L27 42" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {idx === 5 && (
        /* بيت الزنجبيل */
        <g>
          <rect x="17" y="32" width="30" height="24" rx="2.5" fill="#B45309" stroke="#78350F" strokeWidth="1.4" />
          <polygon points="13,34 32,16 51,34" fill="#92400E" />
          <path d="M13 34 L32 16 L51 34" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M27 56 L27 42 C27 38 37 38 37 42 L37 56 Z" fill="#FDE68A" stroke="#78350F" strokeWidth="1.4" />
          <circle cx="22" cy="40" r="2.5" fill="#34D399" />
          <circle cx="42" cy="40" r="2.5" fill="#E11D48" />
        </g>
      )}

      {idx === 6 && (
        /* كوب الكاكاو الدافئ */
        <g>
          <path d="M44 33 C51 33 51 47 44 47" stroke="#DC2626" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M19 28 L45 28 L43 52 C43 55 21 55 21 52 Z" fill="#DC2626" stroke="#991B1B" strokeWidth="1.4" />
          <ellipse cx="32" cy="28" rx="13" ry="3.8" fill="#78350F" />
          <rect x="24" y="23" width="6" height="5" rx="1.5" fill="#FFFFFF" />
          <rect x="31" y="22" width="6" height="5" rx="1.5" fill="#FEF3C7" />
          <path d="M27 40 L37 40 M32 35 L32 45" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {idx === 7 && (
        /* دبدوب العيد */
        <g>
          <circle cx="21" cy="22" r="5" fill="#B45309" />
          <circle cx="43" cy="22" r="5" fill="#B45309" />
          <circle cx="32" cy="30" r="11.5" fill="#D97706" />
          <ellipse cx="32" cy="47" rx="12" ry="11" fill="#D97706" />
          <ellipse cx="32" cy="33" rx="5.5" ry="4" fill="#FDE68A" />
          <circle cx="28" cy="28" r="1.4" fill="#0F172A" />
          <circle cx="36" cy="28" r="1.4" fill="#0F172A" />
          <circle cx="32" cy="32" r="2" fill="#451A03" />
          <path d="M25 38 L32 41 L25 44 Z M39 38 L32 41 L39 44 Z" fill="#E11D48" />
          <circle cx="32" cy="41" r="2.2" fill="#F5C953" />
        </g>
      )}

      {idx === 8 && (
        /* جورب العيد الأحمر */
        <g>
          <rect x="23" y="16" width="20" height="7" rx="3" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
          <path
            d="M25 23 L41 23 L41 44 C41 53 20 56 17 50 C14 45 20 40 25 40 Z"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="1.4"
          />
          <path d="M33 29 L33 39 M28 34 L38 34" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};
