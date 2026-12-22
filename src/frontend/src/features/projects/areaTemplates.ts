// The built-in area templates (spec FR-021). They exist only here: the server knows no templates and
// only offers a generic set-up of a project without areas.

/** One area of a template, as the set-up request sends it */
export interface AreaTemplateArea {
  name: string;
  description: string;
  /** Whole percent */
  targetWorkloadShare: number;
}

/** A named, ordered set of areas whose shares total 100 % */
export interface AreaTemplate {
  id: 'full-software-development' | 'only-implementation';
  name: string;
  areas: readonly AreaTemplateArea[];
}

const implementationDescription = "Building the solution: development, code review and the developers' own testing.";

/** The templates offered to a project without areas, in the order they are shown */
export const areaTemplates: readonly AreaTemplate[] = [
  {
    id: 'full-software-development',
    name: 'Full Software Development',
    areas: [
      {
        name: 'Analysis',
        description:
          'Gathering and refining requirements, analysing the current state and the domain, and agreeing the scope with the client.',
        targetWorkloadShare: 15,
      },
      {
        name: 'Design',
        description: 'Solution architecture, technical design, user interface and user experience design.',
        targetWorkloadShare: 10,
      },
      { name: 'Implementation', description: implementationDescription, targetWorkloadShare: 55 },
      {
        name: 'Project management',
        description: 'Planning, coordination, communication with the client, reporting and risk management.',
        targetWorkloadShare: 10,
      },
      {
        name: 'Delivery',
        description: 'Testing, deployment, release, documentation and handover to the client.',
        targetWorkloadShare: 10,
      },
      { name: 'Others', description: 'Work that fits none of the other areas.', targetWorkloadShare: 0 },
    ],
  },
  {
    id: 'only-implementation',
    name: 'Only Implementation',
    areas: [
      { name: 'Implementation', description: implementationDescription, targetWorkloadShare: 100 },
      {
        name: 'Others',
        description: 'Everything else needed to finish the work: coordination, testing, deployment.',
        targetWorkloadShare: 0,
      },
    ],
  },
];
