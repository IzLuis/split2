'use client';

import { useState, useTransition } from 'react';
import { Radio, RadioGroup, Label } from '@animate-ui/react/primitives/react-aria';
import { motion } from 'motion/react';
import { RiCheckLine, RiPaletteLine } from '@remixicon/react';
import { MemberAvatar } from '@/components/member-avatar';
import { toast } from '@/components/base/toast/toast';
import { Card, CardHeader } from '@/components/ui/surface';
import { tx, type Locale } from '@/lib/i18n/shared';
import { MEMBER_COLOR_COUNT, memberColorClasses } from '@/lib/member-colors';
import { cx } from '@/utils/cx';
import { updateMemberColorAction } from './color-actions';

export function MemberColorPicker({
  initialColor,
  name,
  locale,
}: {
  initialColor: number;
  name: string;
  locale: Locale;
}) {
  const [color, setColor] = useState(initialColor);
  const [isPending, startTransition] = useTransition();

  const choose = (next: number) => {
    const previous = color;
    setColor(next);
    startTransition(async () => {
      // A thrown error (network, expired session) must not take the page down.
      const result = await updateMemberColorAction(next).catch(() => ({ ok: false }));
      if (!result.ok) {
        setColor(previous);
        toast.error(tx(locale, 'Could not save your color.', 'No se pudo guardar tu color.'));
      }
    });
  };

  return (
    <Card>
      <CardHeader
        icon={RiPaletteLine}
        title={tx(locale, 'Your color', 'Tu color')}
        description={tx(
          locale,
          'People see you in this color in every group.',
          'Así te ven los demás en todos los grupos.',
        )}
        actions={
          <motion.span key={color} initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }}>
            <MemberAvatar name={name} colorIndex={color} size="lg" />
          </motion.span>
        }
      />
      <RadioGroup
        value={String(color)}
        onChange={(value) => choose(Number(value))}
        isDisabled={isPending}
        orientation="horizontal"
        className="mt-5"
      >
        <Label className="sr-only">{tx(locale, 'Your color', 'Tu color')}</Label>
        <div className="flex flex-wrap gap-2.5">
          {Array.from({ length: MEMBER_COLOR_COUNT }, (_, index) => (
            <Radio
              key={index}
              value={String(index)}
              aria-label={`${tx(locale, 'Color', 'Color')} ${index + 1}`}
              className={cx(
                'flex size-9 cursor-pointer items-center justify-center rounded-full outline-none transition-transform',
                'hover:scale-110 data-[pressed]:scale-95 data-[disabled]:cursor-wait',
                'data-[selected]:ring-2 data-[selected]:ring-offset-2 data-[selected]:ring-offset-background-primary-default',
                'data-[focus-visible]:ring-2 data-[focus-visible]:ring-border-focus-ring data-[focus-visible]:ring-offset-2 data-[focus-visible]:ring-offset-background-primary-default',
                memberColorClasses(index).solid,
                memberColorClasses(index).ring,
              )}
            >
              {({ isSelected }) => (
                <span data-slot="radio-group-indicator" className="flex items-center justify-center">
                  {isSelected ? <RiCheckLine className="size-5 text-text-white" aria-hidden /> : null}
                </span>
              )}
            </Radio>
          ))}
        </div>
      </RadioGroup>
    </Card>
  );
}
