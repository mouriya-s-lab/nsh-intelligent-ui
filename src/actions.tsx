import { Text, View, reduceMotion, token, type JSX, type ViewStyle } from 'nsh'
import { Button as NativeButton } from 'nsh/base'
import { color, radius, type Look, type Radius } from './appearance'
import { useFormSubmit } from './form'
import { Icon } from './icons'

type Action = Look & {
  action?: () => void
  disabled?: boolean
  submit?: boolean
}

type Variant = 'solid' | 'outline' | 'soft' | 'ghost'
type Tone = 'primary' | 'danger' | 'success'

export type ButtonProps = Action & {
  label: string
  variant?: Variant
  color?: Tone
  size?: 'sm' | 'md' | 'lg'
  icon?: string
  block?: boolean
}

export type IconButtonProps = Action & {
  icon: string
  label?: string
  variant?: Exclude<Variant, 'soft'>
}

export type PressableProps = Action & {
  children: JSX.Element
  selected?: boolean
  label?: string
  padding?: number
  background?: string
  radius?: Radius
}

function useButtonAction(props: Action, submitWhenActionless = false) {
  const submit = useFormSubmit()
  const runAction = () => props.action?.()
  return () => {
    if (props.submit ?? (submitWhenActionless && !props.action)) submit(runAction)
    else runAction()
  }
}

const control = 'cursor-pointer disabled:cursor-default focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[3px]'
const pill = `${control} flex-row items-center justify-center rounded-full disabled:opacity-40 transition-colors duration-150`
const sizes = {
  sm: { height: 'min-h-8', padding: 'px-3', fontSize: 13 },
  md: { height: 'min-h-9', padding: 'px-4', fontSize: 14 },
  lg: { height: 'min-h-11', padding: 'px-5', fontSize: 15 },
}
const surfaces: Record<Variant, string> = {
  solid: 'bg-foreground hover:opacity-90 active:opacity-80',
  outline: 'border border-border bg-background hover:bg-accent active:bg-muted',
  soft: 'bg-muted hover:bg-accent active:opacity-80',
  ghost: 'bg-transparent hover:bg-accent active:bg-muted',
}

function buttonInk(variant: Variant, tone: Tone = 'primary') {
  if (variant === 'solid') return token('background')
  return tone === 'primary' ? token('foreground') : color(tone)
}

export function Button(props: ButtonProps) {
  const activate = useButtonAction(props, true)
  const variant = () => props.variant ?? 'solid'
  const size = () => props.size ?? 'md'
  const ink = () => buttonInk(variant(), props.color)
  return (
    <NativeButton
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={activate}
      class={`${pill} max-w-full gap-[7px] ${sizes[size()].height} ${variant() === 'ghost' ? 'px-[10px]' : sizes[size()].padding} ${surfaces[variant()]} ${props.block ? 'self-stretch w-full' : 'self-start'} ${props.class ?? ''}`}
      style={[variant() === 'solid' && props.color !== undefined && props.color !== 'primary' && { backgroundColor: color(props.color) }, props.style]}
    >
      <If when={props.icon}>
        {(name) => <Icon name={name()} size={size() === 'sm' ? 'sm' : 'md'} color={ink()} />}
      </If>
      <Text style={{ flexShrink: 1, minWidth: 0, textAlign: 'center', fontSize: sizes[size()].fontSize, fontWeight: 560, color: ink() }}>{props.label}</Text>
    </NativeButton>
  )
}

export function IconButton(props: IconButtonProps) {
  const activate = useButtonAction(props)
  const variant = () => props.variant ?? 'outline'
  return (
    <NativeButton
      accessibilityLabel={props.label || props.icon}
      tooltip={props.label || undefined}
      disabled={props.disabled}
      onPress={activate}
      hitSlop={6}
      class={`${pill} self-start w-8 h-8 ${surfaces[variant()]} ${props.class ?? ''}`}
      style={props.style}
    >
      <Icon name={props.icon} size="md" color={variant() === 'ghost' ? token('muted-foreground') : buttonInk(variant())} />
    </NativeButton>
  )
}

function wash(alpha: string) {
  const tint = token('foreground').slice(0, 7) + alpha
  return `linear-gradient(${tint}, ${tint})`
}

function tileState(alpha: string, scale: number): ViewStyle {
  return { backgroundImage: wash(alpha), scale: reduceMotion() ? 1 : scale }
}

export function Pressable(props: PressableProps) {
  const activate = useButtonAction(props)
  return (
    <NativeButton
      accessibilityLabel={props.label}
      accessibilityState={{ pressed: props.selected }}
      selected={props.selected}
      disabled={props.disabled}
      onPress={activate}
      class={`${control} relative flex-col min-w-0 ${props.class ?? ''}`}
      style={[{
        padding: props.padding !== undefined && Number.isFinite(props.padding) ? Math.max(0, props.padding) * 4 : undefined,
        backgroundColor: color(props.background, true),
        borderRadius: radius(props.radius ?? 'lg'),
        transitionProperty: 'transform, box-shadow',
        transitionDuration: reduceMotion() ? 0 : 120,
        transitionTimingFunction: 'ease-out',
        boxShadow: props.selected ? [{ inset: true, x: 0, y: 0, spread: 1, color: token('foreground').slice(0, 7) + '33' }] : undefined,
        backgroundImage: props.selected ? wash('0f') : undefined,
      }, props.style]}
      hoverStyle={tileState('0d', 1.01)}
      activeStyle={tileState('14', 0.98)}
    >
      {props.children}
      <If when={props.selected}>
        <View accessibilityElementsHidden={true} class="absolute top-2 right-2 w-[18px] h-[18px] items-center justify-center rounded-full bg-foreground" style={{ pointerEvents: 'none' }}>
          <Icon name="check" size="sm" color={token('background')} />
        </View>
      </If>
    </NativeButton>
  )
}
