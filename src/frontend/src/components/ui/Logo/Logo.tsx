import { useId, type SVGProps } from 'react';
import type { Size } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import styles from './Logo.module.scss';

export interface LogoProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  /** Accessible name. Without it the logo is decorative and hidden from assistive technology. */
  title?: string;
  /** Height from --logo-size-*; the width follows the artwork's aspect ratio */
  size?: Size;
}

/** The Drozdimate bird mark. It takes its color from the surrounding text color. */
export function Logo({ title, size = 'md', className, ...props }: LogoProps) {
  const titleId = useId();
  const accessibility = title
    ? { role: 'img', 'aria-labelledby': titleId }
    : { 'aria-hidden': true, focusable: 'false' as const };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 364 319"
      className={cx(styles.Root, styles[size], className)}
      {...accessibility}
      {...props}
    >
      {title && <title id={titleId}>{title}</title>}
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M0 318.369C0 318.369 141.175 114.482 190.086 51.2442C238.997 -11.9935 325.549 9.81264 325.549 51.2442V55.6054L363.785 82.8631L323.364 105.759C252.355 274.757 95.0429 323.82 0 318.369ZM42.6054 295.473C42.6054 295.473 179.161 101.398 211.935 58.8764C246.893 21.806 304.793 30.5284 303.7 55.6032V67.5988L323.364 80.6825L305.885 91.5855C243.616 244.228 113.614 288.931 42.6054 295.473Z"
      />
      <path
        fill="currentColor"
        d="M105.968 133.017C46.9756 122.114 21.8493 79.5923 21.8493 79.5923L4.37012 88.3147C4.37012 88.3147 32.7737 139.559 102.69 152.643L105.968 133.017Z"
      />
      <path
        fill="currentColor"
        d="M128.909 104.67C63.362 87.2248 44.7904 35.9805 44.7904 35.9805L24.0339 43.6126C24.0339 43.6126 44.7904 104.67 123.447 126.476L128.909 104.67Z"
      />
      <path
        fill="currentColor"
        d="M149.666 71.9601C93.9509 56.6958 75.3792 0 75.3792 0L52.4377 6.54183C52.4377 6.54183 71.0094 75.231 143.111 94.8565L149.666 71.9601Z"
      />
      <path
        fill="currentColor"
        d="M267.678 86.295C274.627 86.295 280.261 81.1049 280.261 74.7025C280.261 68.3 274.627 63.1099 267.678 63.1099C260.728 63.1099 255.095 68.3 255.095 74.7025C255.095 81.1049 260.728 86.295 267.678 86.295Z"
      />
    </svg>
  );
}
