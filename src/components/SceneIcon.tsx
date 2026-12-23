import {
  AlertTriangle,
  Calendar,
  CarFront,
  CheckSquare,
  Clapperboard,
  Coffee,
  FileText,
  Mic2,
  Package,
  ParkingSquare,
  Plane,
  Ticket,
  TrainFront,
  Users,
} from 'lucide-react';
import { SCENE_MAP } from '../constants/scenes';
import type { SparkCategory } from '../types';

interface SceneIconProps {
  category: SparkCategory;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function SceneIcon({ category, size = 'md', className = '' }: SceneIconProps) {
  const scene = SCENE_MAP[category] || SCENE_MAP.note;
  const dim =
    size === 'sm'
      ? 'h-9 w-9 rounded-xl'
      : size === 'lg'
        ? 'h-12 w-12 rounded-2xl'
        : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 24 : 20;

  const IconComponent = (() => {
    switch (category) {
      case 'todo':
        return CheckSquare;
      case 'schedule':
        return Calendar;
      case 'note':
        return FileText;
      case 'pickup_parcel':
        return Package;
      case 'pickup_food':
        return Coffee;
      case 'parking':
        return ParkingSquare;
      case 'ride':
        return CarFront;
      case 'train':
        return TrainFront;
      case 'flight':
        return Plane;
      case 'movie':
        return Clapperboard;
      case 'concert':
        return Mic2;
      case 'coupon':
        return Ticket;
      case 'queue':
        return Users;
      case 'urgent':
        return AlertTriangle;
      default:
        return FileText;
    }
  })();

  return (
    <div
      className={`flex shrink-0 items-center justify-center ${dim} ${className}`}
      style={{
        backgroundColor: scene.surfaceTint,
        color: scene.accentColor,
      }}
      aria-hidden="true"
    >
      <IconComponent size={iconSize} strokeWidth={2} />
    </div>
  );
}
