// 훅이 없는 공용 컴포넌트: 서버·클라이언트 컴포넌트 양쪽에서 쓸 수 있도록 'use client'를 두지 않는다.
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';

export type ButtonVariant = 'primary' | 'outline' | 'text' | 'navy' | 'kakao' | 'naver' | 'apple';
export type ButtonSize = 'app' | 'console';

interface ButtonBaseProps {
  variant?: ButtonVariant;
  /** app: 높이 50 · 둥글기 12 / console: 높이 44 · 둥글기 10 */
  size?: ButtonSize;
  /** 가로 꽉 채우기 */
  block?: boolean;
  /** 글자 앞 아이콘(장식용, aria-hidden 처리 권장) */
  icon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export type ButtonAsButtonProps = ButtonBaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & { href?: undefined };

export type ButtonAsLinkProps = ButtonBaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children' | 'href'> & {
    href: string;
    disabled?: boolean;
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-surface border border-primary',
  outline: 'bg-surface text-ink border border-line',
  text: 'bg-transparent text-primary border border-transparent',
  navy: 'bg-navy text-surface border border-navy',
  kakao: 'bg-kakao text-kakao-ink border border-kakao',
  naver: 'bg-naver text-surface border border-naver',
  apple: 'bg-apple text-surface border border-apple',
};

const sizeClass: Record<ButtonSize, string> = {
  app: 'h-12.5 rounded-button-app px-5',
  console: 'h-11 rounded-button-console px-4',
};

const disabledClass = 'bg-line text-muted border-line cursor-not-allowed';

export function buttonClassName({
  variant = 'primary',
  size = 'app',
  block = false,
  disabled = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  disabled?: boolean;
  className?: string;
}): string {
  return cx(
    'inline-flex min-w-11 items-center justify-center gap-2 whitespace-nowrap text-body font-bold transition-opacity',
    sizeClass[size],
    disabled ? disabledClass : cx(variantClass[variant], 'hover:opacity-90 active:opacity-80'),
    block && 'w-full',
    className,
  );
}

export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const { variant, size, block, icon, className, children, href, disabled, ...rest } = props;
    const cls = buttonClassName({ variant, size, block, disabled, className });
    if (disabled) {
      return (
        <a role="link" aria-disabled="true" className={cls} {...rest}>
          {icon}
          {children}
        </a>
      );
    }
    return (
      <a href={href} className={cls} {...rest}>
        {icon}
        {children}
      </a>
    );
  }
  const { variant, size, block, icon, className, children, type = 'button', disabled, href: _href, ...rest } = props;
  return (
    <button
      type={type}
      disabled={disabled}
      className={buttonClassName({ variant, size, block, disabled, className })}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
