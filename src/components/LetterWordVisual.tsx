import React from 'react';
import type { AlphabetLetterItem } from '../content/alphabet';
import { ObjectGlyph } from './Illustrations';

interface LetterWordVisualProps {
  item: AlphabetLetterItem;
  size?: number;
  className?: string;
}

const CustomLetterGlyph: React.FC<{ upper: string; size: number }> = ({ upper, size }) => {
  switch (upper) {
    case 'C': // Cangkir
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="30" cy="52" rx="20" ry="4.5" fill="#DDD6FE" />
          <path d="M44 29H48.5C52 29 54.5 31.4 54.5 34.8C54.5 38.2 52 40.6 48.5 40.6H44" stroke="#6D28D9" strokeWidth="4" strokeLinecap="round" />
          <path d="M14 26H45V39C45 45.6 39.6 51 33 51H26C19.4 51 14 45.6 14 39V26Z" fill="#7C3AED" />
          <rect x="14" y="33" width="31" height="5" fill="#F5C451" />
          <ellipse cx="29.5" cy="26" rx="15.5" ry="3.5" fill="#C4B5FD" />
          <ellipse cx="29.5" cy="26" rx="12" ry="2.2" fill="#92400E" />
          <path d="M24 19C23 16 25 14 24 11M31 18C30 15 32 13 31 10M37 19C36 16 38 14 37 11" stroke="#A78BFA" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'E': // Ember
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M16 23C16 12.5 23.2 8 32 8C40.8 8 48 12.5 48 23" stroke="#0F1B3D" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M14 23H50L44.5 52C44 54.4 42 56 39.5 56H24.5C22 56 20 54.4 19.5 52L14 23Z" fill="#3B82F6" />
          <path d="M16.5 34H47.5" stroke="#93C5FD" strokeWidth="3.5" />
          <rect x="12" y="20" width="40" height="6" rx="3" fill="#1D4ED8" />
          <circle cx="15" cy="23" r="2.2" fill="#F5C451" />
          <circle cx="49" cy="23" r="2.2" fill="#F5C451" />
        </svg>
      );
    case 'F': // Foto
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="11" y="10" width="42" height="44" rx="6" fill="#FFFFFF" stroke="#C4B5FD" strokeWidth="2.8" />
          <rect x="16" y="15" width="32" height="27" rx="3" fill="#DBEAFE" />
          <circle cx="24" cy="23" r="4" fill="#F5C451" />
          <path d="M16 42L27 29L35 37L40 31L48 42H16Z" fill="#10B981" />
          <path d="M16 42L27 29L33 42H16Z" fill="#059669" />
          <rect x="22" y="46.5" width="20" height="3" rx="1.5" fill="#DDD6FE" />
        </svg>
      );
    case 'L': // Lampu
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 6V11M13 14L17 18M51 14L47 18M9 30H14M50 30H55" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 14C22.6 14 16 20.8 16 29.5C16 35.2 19.3 39.7 23 43.2C24 44.1 24.5 45.4 24.5 46.8V48H39.5V46.8C39.5 45.4 40 44.1 41 43.2C44.7 39.7 48 35.2 48 29.5C48 20.8 41.4 14 32 14Z" fill="#FDE047" stroke="#D97706" strokeWidth="2.4" />
          <path d="M27 36L30 29L34 29L37 36" stroke="#B45309" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="24" y="48" width="16" height="5" rx="2" fill="#0F1B3D" />
          <rect x="26.5" y="53" width="11" height="4.5" rx="2.2" fill="#475569" />
        </svg>
      );
    case 'N': // Nanas
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 8L26 24H38L32 8Z" fill="#059669" />
          <path d="M20 13L25 25L31 23L20 13Z" fill="#10B981" />
          <path d="M44 13L39 25L33 23L44 13Z" fill="#10B981" />
          <rect x="19" y="23" width="26" height="33" rx="13" fill="#F59E0B" />
          <path d="M22 33L42 46M22 44L40 53M24 26L43 38M42 33L22 46M42 44L24 53M40 26L21 38" stroke="#B45309" strokeWidth="1.8" strokeOpacity="0.65" />
        </svg>
      );
    case 'O': // Obat
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="21" y="10" width="22" height="9" rx="3" fill="#0F1B3D" />
          <rect x="17" y="19" width="30" height="35" rx="7" fill="#10B981" />
          <rect x="17" y="27" width="30" height="19" fill="#FFFFFF" />
          <path d="M32 30.5V42.5M26 36.5H38" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'Q': // Qari (kitab di atas rehal)
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M18 54L32 41L46 54" stroke="#92400E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 21C18 19 26 22 32 28V44C26 39 18 36 10 38V21Z" fill="#FEF3C7" stroke="#0F1B3D" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M54 21C46 19 38 22 32 28V44C38 39 46 36 54 38V21Z" fill="#FFFBEB" stroke="#0F1B3D" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M16 27H26M16 32H25M38 27H48M39 32H48" stroke="#6D28D9" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="14" r="3" fill="#F5C451" />
        </svg>
      );
    case 'T': // Topi
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="30" cy="18" r="3" fill="#F5C451" />
          <path d="M12 40C12 27.8 20.1 20 30 20C39.9 20 48 27.8 48 40H12Z" fill="#0F1B3D" />
          <path d="M10 40H48C53 40 56 42.6 56 45.2C56 46.8 54.4 48 52 48H14C11.5 48 10 46.5 10 44V40Z" fill="#6D28D9" />
          <circle cx="30" cy="32" r="4.5" fill="#F5C451" />
        </svg>
      );
    case 'V': // Vas
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 31V18" stroke="#059669" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M32 25C26 24 23 21 22 18C27 18 30 20 32 25Z" fill="#10B981" />
          <path d="M32 25C38 24 41 21 42 18C37 18 34 20 32 25Z" fill="#10B981" />
          <circle cx="32" cy="14" r="5" fill="#F43F5E" />
          <circle cx="27" cy="16" r="3.5" fill="#FB7185" />
          <circle cx="37" cy="16" r="3.5" fill="#FB7185" />
          <circle cx="32" cy="15" r="2.2" fill="#FDE047" />
          <path d="M24 31H40L38 36C44 40 44 49 38 55H26C20 49 20 40 26 36L24 31Z" fill="#7C3AED" />
          <rect x="22" y="29" width="20" height="4.5" rx="2.2" fill="#5B21B6" />
          <path d="M23 45H41" stroke="#F5C451" strokeWidth="2.6" />
        </svg>
      );
    case 'W': // Wortel
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 21L26 9M32 21V7M32 21L38 9" stroke="#059669" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M21 24C21 20.5 25.5 19 32 19C38.5 19 43 20.5 43 24L35 53C34.4 55.2 33.4 56 32 56C30.6 56 29.6 55.2 29 53L21 24Z" fill="#F97316" />
          <path d="M24 29H31M33 36H39M27 43H33" stroke="#C2410C" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'X': // Xilofon
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="10" y="29" width="44" height="6" rx="3" fill="#0F1B3D" />
          <rect x="11" y="16" width="7" height="32" rx="3.5" fill="#EF4444" />
          <rect x="20" y="19" width="7" height="26" rx="3.5" fill="#F59E0B" />
          <rect x="29" y="21" width="7" height="22" rx="3.5" fill="#10B981" />
          <rect x="38" y="23" width="7" height="18" rx="3.5" fill="#3B82F6" />
          <rect x="47" y="25" width="7" height="14" rx="3.5" fill="#7C3AED" />
          <path d="M36 53L52 44" stroke="#92400E" strokeWidth="3" strokeLinecap="round" />
          <circle cx="53" cy="43.5" r="3.2" fill="#F5C451" />
        </svg>
      );
    case 'Y': // Yoyo
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 34C32 20 39 11 49 12" stroke="#6D28D9" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="51" cy="12.5" r="3.2" stroke="#6D28D9" strokeWidth="2.4" />
          <circle cx="29" cy="39" r="16" fill="#0F1B3D" />
          <circle cx="29" cy="39" r="12.5" fill="#EC4899" />
          <circle cx="29" cy="39" r="6.5" fill="#F5C451" />
          <circle cx="29" cy="39" r="2.5" fill="#FFFFFF" />
        </svg>
      );
    case 'Z': // Zebra
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M18 14L24 24L15 26L18 14Z" fill="#0F1B3D" />
          <path d="M46 14L40 24L49 26L46 14Z" fill="#0F1B3D" />
          <rect x="19" y="18" width="26" height="33" rx="12" fill="#FFFFFF" stroke="#0F1B3D" strokeWidth="2.6" />
          <path d="M27 18V27M32 18V29M37 18V27" stroke="#0F1B3D" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M20 31L26 33M44 31L38 33" stroke="#0F1B3D" strokeWidth="3" strokeLinecap="round" />
          <rect x="20" y="38" width="24" height="13" rx="8" fill="#1E293B" />
          <circle cx="27" cy="44" r="1.8" fill="#FFFFFF" />
          <circle cx="37" cy="44" r="1.8" fill="#FFFFFF" />
          <circle cx="26" cy="34" r="2" fill="#0F1B3D" />
          <circle cx="38" cy="34" r="2" fill="#0F1B3D" />
        </svg>
      );
  }
};

export const LetterWordVisual: React.FC<LetterWordVisualProps> = ({ item, size = 60, className = '' }) => {
  if (item.objectKey) {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <ObjectGlyph objectKey={item.objectKey} size={size} />
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
      <CustomLetterGlyph upper={item.upper} size={size} />
    </span>
  );
};
