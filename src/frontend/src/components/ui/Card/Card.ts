import { CardBody, CardFooter, CardHeader, CardLink, CardRoot, CardTitle } from './CardParts';

export type { CardLinkProps, CardRootProps, CardTitleProps } from './CardParts';

/** Compound card: Root, Header, Title, Body, Footer and Link */
export const Card = {
  Root: CardRoot,
  Header: CardHeader,
  Title: CardTitle,
  Body: CardBody,
  Footer: CardFooter,
  Link: CardLink,
};
