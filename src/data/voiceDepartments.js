// Maps all 9 visual voice-complaint department tiles to their custom illustrations and accessible colors.

import electricityImg from '../assets/departments/electricity.jpg';
import waterImg from '../assets/departments/water.jpg';
import roadsImg from '../assets/departments/roads.jpg';
import revenueImg from '../assets/departments/revenue.jpg';
import rationImg from '../assets/departments/ration.jpg';
import pensionImg from '../assets/departments/pension.jpg';
import healthImg from '../assets/departments/health.jpg';
import policeImg from '../assets/departments/police.jpg';
import otherImg from '../assets/departments/other.jpg';

export const VOICE_DEPARTMENTS = [
  {
    id: 'electricity',
    image: electricityImg,
    cardBg: 'bg-amber-50 hover:bg-amber-100/80',
    borderColor: 'border-amber-300',
    selectedRing: 'border-ukSaffron bg-amber-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-amber-200 text-amber-950',
  },
  {
    id: 'water',
    image: waterImg,
    cardBg: 'bg-sky-50 hover:bg-sky-100/80',
    borderColor: 'border-sky-300',
    selectedRing: 'border-ukSaffron bg-sky-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-sky-200 text-sky-950',
  },
  {
    id: 'roads',
    image: roadsImg,
    cardBg: 'bg-slate-100 hover:bg-slate-200/70',
    borderColor: 'border-slate-300',
    selectedRing: 'border-ukSaffron bg-slate-200 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-slate-300 text-slate-900',
  },
  {
    id: 'ration',
    image: rationImg,
    cardBg: 'bg-orange-50 hover:bg-orange-100/80',
    borderColor: 'border-orange-300',
    selectedRing: 'border-ukSaffron bg-orange-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-orange-200 text-orange-950',
  },
  {
    id: 'pension',
    image: pensionImg,
    cardBg: 'bg-indigo-50 hover:bg-indigo-100/80',
    borderColor: 'border-indigo-300',
    selectedRing: 'border-ukSaffron bg-indigo-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-indigo-200 text-indigo-950',
  },
  {
    id: 'health',
    image: healthImg,
    cardBg: 'bg-rose-50 hover:bg-rose-100/80',
    borderColor: 'border-rose-300',
    selectedRing: 'border-ukSaffron bg-rose-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-rose-200 text-rose-950',
  },
  {
    id: 'revenue',
    image: revenueImg,
    cardBg: 'bg-emerald-50 hover:bg-emerald-100/80',
    borderColor: 'border-emerald-300',
    selectedRing: 'border-ukSaffron bg-emerald-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-emerald-200 text-emerald-950',
  },
  {
    id: 'police',
    image: policeImg,
    cardBg: 'bg-blue-50 hover:bg-blue-100/80',
    borderColor: 'border-blue-300',
    selectedRing: 'border-ukSaffron bg-blue-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-blue-200 text-blue-950',
  },
  {
    id: 'other',
    image: otherImg,
    cardBg: 'bg-teal-50 hover:bg-teal-100/80',
    borderColor: 'border-teal-300',
    selectedRing: 'border-ukSaffron bg-teal-100 ring-4 ring-ukSaffron/30',
    badgeBg: 'bg-teal-200 text-teal-950',
  },
];

export function getVoiceDepartmentById(id) {
  return VOICE_DEPARTMENTS.find((d) => d.id === id) || VOICE_DEPARTMENTS[VOICE_DEPARTMENTS.length - 1];
}

// Physical field departments where a quick photo adds immediate diagnostic value before morning callback.
export const PHOTO_RECOMMENDED_DEPT_IDS = new Set([
  'electricity',
  'water',
  'roads',
  'health',
  'other',
]);

export function isPhotoRecommendedForDept(deptId) {
  return PHOTO_RECOMMENDED_DEPT_IDS.has(deptId);
}
