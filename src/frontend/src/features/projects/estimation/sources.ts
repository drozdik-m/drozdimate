import smartPaper from '@/assets/sources/smart-robust-default-correlation-2013.pdf';
import gaoGuide from '@/assets/sources/gao-20-195g-cost-estimating-guide-2020.pdf';
import jorgensenPaper from '@/assets/sources/jorgensen-ignorance-of-confidence-levels-2014.pdf';

/** A document the texts about estimation rely on (FR-033) */
export interface Source {
  /** Author, title and year, so it can still be found when the address stops working */
  title: string;
  /** Where its publisher keeps it */
  address: string;
  /** The copy this app serves. Missing where the rights allow none, see assets/sources/README.md */
  copy?: SourceCopy;
}

export interface SourceCopy {
  address: string;
  /** How many pages of the file come before the one with the printed number 1 */
  pagesBefore?: number;
}

/** The numbers are those of specs/008-pert-estimates/settings-texts.md, which `texts.test.tsx` compares */
export const sources = {
  S1: {
    title: 'Christian Smart: Robust Default Correlation for Cost Risk Analysis (2013)',
    address: 'https://www.iceaaonline.com/wp-content/uploads/2014/10/Smart-RobustDefaultCorrelation.pdf',
    copy: { address: smartPaper },
  },
  S2: {
    title: 'US Government Accountability Office: Cost Estimating and Assessment Guide (2020)',
    address: 'https://www.gao.gov/products/gao-20-195g',
    copy: { address: gaoGuide, pagesBefore: 12 },
  },
  S3: {
    title: 'Magne Jørgensen: The Ignorance of Confidence Levels in Minimum-Maximum Software Development Effort Intervals (2014)',
    address: 'https://cms.simula.no/sites/default/files/publications/Simula.simula.2500.pdf',
    copy: { address: jorgensenPaper },
  },
  S4: {
    title:
      'Malcolm, Roseboom, Clark, Fazar: Application of a Technique for Research and Development Program Evaluation (1959), the origin of PERT',
    address: 'https://doi.org/10.1287/opre.7.5.646',
  },
  S5: {
    title: 'Steve McConnell: Software Estimation: Demystifying the Black Art (2006)',
    address: 'https://www.oreilly.com/library/view/software-estimation-demystifying/0735605351/',
  },
} as const satisfies Record<string, Source>;

/** One source of a text, with its printed page number when only that page matters */
export interface SourceReference {
  source: Source;
  page?: number;
}
