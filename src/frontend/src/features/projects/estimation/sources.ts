/** A document the texts about estimation rely on. The app links to it and holds no copy (FR-033) */
export interface Source {
  /** Author, title and year, so it can still be found when the address stops working */
  title: string;
  address: string;
}

/** The numbers are those of specs/008-pert-estimates/settings-texts.md, which `texts.test.tsx` compares */
export const sources = {
  S1: {
    title: 'Christian Smart: Robust Default Correlation for Cost Risk Analysis (2013)',
    address: 'https://www.iceaaonline.com/wp-content/uploads/2014/10/Smart-RobustDefaultCorrelation.pdf',
  },
  S2: {
    title: 'US Government Accountability Office: Cost Estimating and Assessment Guide (2020)',
    address: 'https://www.gao.gov/products/gao-20-195g',
  },
  S3: {
    title: 'Magne Jørgensen: The Ignorance of Confidence Levels in Minimum-Maximum Software Development Effort Intervals (2014)',
    address: 'https://cms.simula.no/sites/default/files/publications/Simula.simula.2500.pdf',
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

/** One source of a text, with the page when only that one matters */
export interface SourceReference {
  source: Source;
  page?: number;
}
