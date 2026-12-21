// Equal to ProjectLimits in Drozdimate.Business.Api/Projects, which the server enforces.
// Lengths count UTF-16 code units (`string.length`), as the server and the database do.

/** The longest project name, after trimming */
export const nameMaxLength = 100;

/** The longest project description */
export const descriptionMaxLength = 50_000;
