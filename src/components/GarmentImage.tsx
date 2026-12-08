import { useState } from 'react';
import { Shirt } from 'lucide-react';

interface GarmentImageProps {
  src?: string | null;
  alt: string;
  colorHex?: string;
  className?: string;
}

export function GarmentImage({ src, alt, colorHex = '#8C7F77', className = '' }: GarmentImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2EDE7] text-[#6E5D53] p-4 text-center ${className}`}
        style={{
          backgroundImage: `radial-gradient(circle at 30% 20%, ${colorHex}22, transparent 70%)`,
        }}
      >
        <div
          className="w-10 h-10 rounded-full border border-[#D8CEC2] flex items-center justify-center mb-2"
          style={{ backgroundColor: `${colorHex}18` }}
        >
          <Shirt className="w-5 h-5" style={{ color: colorHex }} />
        </div>
        <span className="text-xs font-medium text-[#6E5D53] line-clamp-2 max-w-[140px]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
