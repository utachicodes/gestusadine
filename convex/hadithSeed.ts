import type { HadithEntry } from "./hadithMatch";

// Curated seed entries for hadith verification (#80): short, famous texts
// whose wording, collection/number, grade, and narrator are well established.
// Deliberately small and high-confidence — anything not in this table (or
// later added by staff via the seed mutation path) verifies as "Unknown"
// rather than risking an invented attribution. Translations are ours;
// grades follow the commonly cited gradings (noted where scholars differ).
export const HADITH_SEED: HadithEntry[] = [
  {
    textAr: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ",
    textEn: "Actions are but by intentions.",
    textFr: "Les actes ne valent que par leurs intentions.",
    source: "Sahih al-Bukhari 1; Sahih Muslim 1907",
    grade: "Sahih (agreed upon)",
    narrator: "Umar ibn al-Khattab",
  },
  {
    textAr: "الدِّينُ النَّصِيحَةُ",
    textEn: "The religion is sincere advice.",
    textFr: "La religion, c'est le conseil sincère.",
    source: "Sahih Muslim 55",
    grade: "Sahih",
    narrator: "Tamim al-Dari",
  },
  {
    textAr: "لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ",
    textEn: "None of you truly believes until he loves for his brother what he loves for himself.",
    textFr: "Aucun de vous ne croit vraiment jusqu'à aimer pour son frère ce qu'il aime pour lui-même.",
    source: "Sahih al-Bukhari 7; Sahih Muslim 45",
    grade: "Sahih (agreed upon)",
    narrator: "Anas ibn Malik",
  },
  {
    textAr: "الطُّهُورُ شَطْرُ الْإِيمَانِ",
    textEn: "Purification is half of faith.",
    textFr: "La purification est la moitié de la foi.",
    source: "Sahih Muslim 223",
    grade: "Sahih",
    narrator: "Abu Malik al-Ash'ari",
  },
  {
    textAr: "مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الْآخِرِ فَلَا يُؤْذِ جَارَهُ",
    textEn: "Whoever believes in Allah and the Last Day, let him not harm his neighbour.",
    textFr: "Celui qui croit en Allah et au Jour dernier, qu'il ne nuise pas à son voisin.",
    source: "Sahih al-Bukhari 6018",
    grade: "Sahih",
    narrator: "Abu Shurayh al-Khuzai",
  },
  {
    textAr: "لَا ضَرَرَ وَلَا ضِرَارَ",
    textEn: "There should be neither harming nor reciprocating harm.",
    textFr: "Ni nuisance ni réciprocité de nuisance.",
    source: "Sunan Ibn Majah 2340; Musnad Ahmad; al-Muwatta' (mursal)",
    grade: "Sahih per al-Albani (routes vary; graded hasan by some)",
    narrator: "Abu Sa'id al-Khudri",
  },
  {
    textAr: "طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ",
    textEn: "Seeking knowledge is obligatory upon every Muslim.",
    textFr: "La quête du savoir est une obligation pour tout musulman.",
    source: "Sunan Ibn Majah 224",
    grade: "Da'if (weak) per al-Albani — its chain is disputed; do not cite it as established",
    narrator: "Anas ibn Malik",
  },
  {
    textAr: "بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ: شَهَادَةِ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ، وَإِقَامِ الصَّلَاةِ، وَإِيتَاءِ الزَّكَاةِ، وَالْحَجِّ، وَصَوْمِ رَمَضَانَ",
    textEn: "Islam is built upon five: testifying that there is no god but Allah and that Muhammad is His Messenger, establishing prayer, giving zakat, Hajj, and fasting Ramadan.",
    textFr: "L'islam est bâti sur cinq : l'attestation qu'il n'y a de dieu que Dieu et que Muhammad est Son Messager, l'accomplissement de la prière, l'aumône légale, le pèlerinage et le jeûne du Ramadan.",
    source: "Sahih al-Bukhari 8; Sahih Muslim 16",
    grade: "Sahih (agreed upon)",
    narrator: "Abdullah ibn Umar",
  },
  {
    textAr: "مَا نَقَصَ مَالٌ مِنْ صَدَقَةٍ",
    textEn: "Charity does not diminish wealth.",
    textFr: "La charité ne diminue pas les biens.",
    source: "Sahih Muslim 2588",
    grade: "Sahih",
    narrator: "Abu Hurayrah",
  },
  {
    textAr: "الْمُسْلِمُ مَنْ سَلِمَ الْمُسْلِمُونَ مِنْ لِسَانِهِ وَيَدِهِ",
    textEn: "The Muslim is the one from whose tongue and hand other Muslims are safe.",
    textFr: "Le musulman est celui dont les autres musulmans sont à l'abri de la langue et de la main.",
    source: "Sahih al-Bukhari 10; Sahih Muslim 40",
    grade: "Sahih (agreed upon)",
    narrator: "Abdullah ibn Amr",
  },
  {
    textAr: "مَنْ صَلَّى الْبَرْدَيْنِ دَخَلَ الْجَنَّةَ",
    textEn: "Whoever prays the two cool prayers (Fajr and 'Asr) will enter Paradise.",
    textFr: "Celui qui accomplit les deux prières fraîches (l'aube et l''asr) entrera au Paradis.",
    source: "Sahih al-Bukhari 574; Sahih Muslim 635",
    grade: "Sahih (agreed upon)",
    narrator: "Abu Musa al-Ash'ari",
  },
  {
    textAr: "الْمُؤْمِنُ الْقَوِيُّ خَيْرٌ وَأَحَبُّ إِلَى اللَّهِ مِنَ الْمُؤْمِنِ الضَّعِيفِ",
    textEn: "The strong believer is better and more beloved to Allah than the weak believer.",
    textFr: "Le croyant fort est meilleur et plus aimé de Dieu que le croyant faible.",
    source: "Sahih Muslim 2664",
    grade: "Sahih",
    narrator: "Abu Hurayrah",
  },
  {
    textAr: "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ",
    textEn: "The best of you are those who learn the Qur'an and teach it.",
    textFr: "Les meilleurs d'entre vous sont ceux qui apprennent le Coran et l'enseignent.",
    source: "Sahih al-Bukhari 5027",
    grade: "Sahih",
    narrator: "Uthman ibn Affan",
  },
  {
    textAr: "مَنْ قَالَ سُبْحَانَ اللَّهِ وَبِحَمْدِهِ فِي يَوْمٍ مِائَةَ مَرَّةٍ حُطَّتْ خَطَايَاهُ وَإِنْ كَانَتْ مِثْلَ زَبَدِ الْبَحْرِ",
    textEn: "Whoever says 'Glory be to Allah and praise Him' one hundred times a day, his sins will be erased even if they are like the foam of the sea.",
    textFr: "Celui qui dit « Gloire à Dieu et louange à Lui » cent fois par jour verra ses péchés effacés, fussent-ils comme l'écume de la mer.",
    source: "Sahih Muslim 2691",
    grade: "Sahih",
    narrator: "Abu Hurayrah",
  },
];
