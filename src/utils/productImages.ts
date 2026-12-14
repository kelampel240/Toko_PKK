import heroTokoAmpel from '../assets/images/hero_toko_ampel_1797217870251.jpg';
import imgKerajinan from '../assets/images/produk_kerajinan_ampel_1797217872074.jpg';
import imgCoklatJajanan from '../assets/images/produk_coklat_jajanan_1797217871463.jpg';
import imgKueNastar from '../assets/images/produk_kue_nastar_1797217871075.jpg';
import imgKripikPisang from '../assets/images/produk_kripik_pisang_1797217870811.jpg';
import imgSambalBumbu from '../assets/images/produk_sambal_bumbu_1797217869968.jpg';

export const HERO_IMAGE_PATH = heroTokoAmpel;

const SEED_IMAGE_MAP: Record<string, string> = {
  R0021: imgKerajinan,
  R0022: imgCoklatJajanan,
  R0023: imgCoklatJajanan,
  R0024: imgCoklatJajanan,
  R0025: imgCoklatJajanan,
  R0026: imgKueNastar,
  R0027: imgCoklatJajanan,
  R0041: imgKerajinan,
  R0042: imgKerajinan,
  R0043: imgCoklatJajanan,
  R0044: imgKripikPisang,
  R0045: imgCoklatJajanan,
  R0046: imgKueNastar,
  R0101: imgSambalBumbu,
  R0141: imgKripikPisang,
  R0142: imgKripikPisang,
  R0143: imgKripikPisang,
  R0144: imgKripikPisang,
  R0145: imgKripikPisang,
  R0146: imgKripikPisang,
};

const CATEGORY_FALLBACK_IMAGE: Record<string, string> = {
  'KAT-1': imgKripikPisang,
  'KAT-2': imgKueNastar,
  'KAT-3': imgCoklatJajanan,
  'KAT-4': imgSambalBumbu,
  'KAT-5': imgKerajinan,
};

export function resolveProductImage(kode: string, fotoUrl?: string, idKategori?: string): string {
  if (fotoUrl && fotoUrl.trim() !== '') {
    return fotoUrl;
  }
  if (SEED_IMAGE_MAP[kode]) {
    return SEED_IMAGE_MAP[kode];
  }
  if (idKategori && CATEGORY_FALLBACK_IMAGE[idKategori]) {
    return CATEGORY_FALLBACK_IMAGE[idKategori];
  }
  return imgKripikPisang;
}
