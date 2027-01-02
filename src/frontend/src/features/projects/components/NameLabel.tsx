import styles from './NameLabel.module.scss';

/**
 * The name of a variant or a module within a text, told apart from the words around it: a name can read like a part of the sentence.
 * Texts that cannot have a style, such as tooltips, put it in quotes instead.
 */
export function NameLabel({ children }: { children: string }) {
  return <span className={styles.Root}>{children}</span>;
}
