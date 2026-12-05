import { useEffect, useMemo, useState } from 'react'
import {
  ActionIcon,
  Alert,
  Button,
  Card,
  FileButton,
  Group,
  Image,
  NavLink,
  NumberInput,
  Select,
  Skeleton,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
  useMantineColorScheme,
  type MantineColorScheme
} from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import {
  TriangleAlert,
  Lock,
  Upload,
  X,
  KeyRound,
  Copy,
  Check,
  BadgeCheck,
  BookOpen,
  CloudDownload,
  RefreshCw,
  Printer
} from 'lucide-react'
import type { PrinterInfo } from '@shared/ipc'
import { UpdatesPanel } from '../../components/UpdatesPanel'
import { UsageGuidePanel } from '../../components/UsageGuidePanel'
import { useI18n } from '../../i18n/LanguageProvider'
import type { Lang } from '../../i18n/strings'
import {
  SETTINGS,
  SETTING_GROUPS,
  GROUP_LABEL,
  type SettingDef
} from '@shared/settings-registry'
import { formatMoney, parseMoney } from '@shared/money'
import type { AppState } from '@shared/app-state'
import type { LicenseState } from '@shared/types'
import { Periods } from './Periods'
import { BackupPanel } from './BackupPanel'

/** Not a settings group — activating/renewing the licence is an ACT. Sentinel, like the periods one. */
const LICENCE_SECTION = '__licence'
/** Updates are an ACT / status panel, not a registry field. */
const UPDATES_SECTION = '__updates'

/**
 * THE LICENCE SECTION — and the ONE place a lapsed shop can renew from inside the app.
 *
 * When a licence expires the shop is READ-ONLY but still open (CLAUDE.md §6), so it never returns to the
 * Activation screen — it lives on Home. Without this panel there was nowhere to enter a new key: the
 * shopkeeper was told "Settings → Licence" by the banner, and there was no such thing. This is it.
 *
 * Crucially it is NOT disabled by `readOnly`: `license.activate` deliberately does not assertWritable, so
 * a fresh valid key can replace an expired one. Every OTHER control on this screen is locked when expired;
 * this is the deliberate exception, because it is the way OUT of expired.
 */
function LicencePanel({
  license,
  onActivated
}: {
  license: LicenseState
  onActivated: (state: AppState) => void
}): React.JSX.Element {
  const clipboard = useClipboard({ timeout: 1000 })
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const expired = license.status === 'expired'
  const active = license.status === 'active'

  async function activate(): Promise<void> {
    if (key.trim() === '' || busy) return
    setBusy(true)
    setError(null)
    const result = await window.pos.license.activate({ key: key.trim() })
    setBusy(false)
    if (result.ok) {
      notifications.show({
        color: 'teal',
        icon: <BadgeCheck size={18} />,
        title: 'Licence activated',
        message: 'Your new key is in. Everything is unlocked again.'
      })
      setKey('')
      onActivated(result.data)
    } else {
      setError(result.error.userMessage)
    }
  }

  return (
    <Card withBorder padding="lg">
      <Group gap="sm" mb="md">
        <KeyRound size={18} />
        <Text fw={600}>Licence</Text>
      </Group>

      <Stack gap="md">
        {/* Where the shop stands right now, in plain words. */}
        <Card withBorder padding="md" bg="var(--mantine-color-default-hover)">
          <Stack gap={6}>
            <Group justify="space-between">
              <Text size="sm" c="dimmed">
                Status
              </Text>
              {active ? (
                <Text size="sm" fw={600} c="teal">
                  Active
                  {license.daysRemaining != null ? ` · ${license.daysRemaining} days left` : ' · lifetime'}
                </Text>
              ) : expired ? (
                <Text size="sm" fw={600} c="red">
                  Expired — new sales are paused
                </Text>
              ) : (
                <Text size="sm" fw={600}>
                  Not activated
                </Text>
              )}
            </Group>
            {'plan' in license && (
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  Plan
                </Text>
                <Text size="sm" tt="capitalize">
                  {license.plan}
                </Text>
              </Group>
            )}
            {'expiresAt' in license && license.expiresAt && (
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  {expired ? 'Expired on' : 'Valid until'}
                </Text>
                <Text size="sm">{new Date(license.expiresAt).toLocaleDateString()}</Text>
              </Group>
            )}
          </Stack>
        </Card>

        {/* The Machine ID the vendor needs to cut a key for THIS computer. Copyable. */}
        <div>
          <Text size="sm" fw={500}>
            Machine ID
          </Text>
          <Text size="xs" c="dimmed" mb={6}>
            Send this to us and we will make a key for this computer.
          </Text>
          <Group gap="xs" wrap="nowrap">
            <TextInput style={{ flex: 1 }} value={license.machineId} readOnly />
            <Tooltip label={clipboard.copied ? 'Copied!' : 'Copy'}>
              <ActionIcon
                variant="light"
                size={36}
                aria-label="Copy machine ID"
                onClick={() => clipboard.copy(license.machineId)}
              >
                {clipboard.copied ? <Check size={16} /> : <Copy size={16} />}
              </ActionIcon>
            </Tooltip>
          </Group>
        </div>

        {/* Enter / renew the key. Works even when the shop is otherwise read-only. */}
        <div>
          <Text size="sm" fw={500}>
            {expired ? 'Enter your new key to renew' : 'Enter a new key'}
          </Text>
          <Text size="xs" c="dimmed" mb={6}>
            Paste the key we sent you, then press Activate.
          </Text>
          <Textarea
            placeholder="Paste your licence key here…"
            autosize
            minRows={2}
            maxRows={5}
            value={key}
            onChange={(event) => setKey(event.currentTarget.value)}
          />
          {error && (
            <Alert color="red" variant="light" icon={<TriangleAlert size={16} />} mt="xs" p="xs">
              <Text size="sm">{error}</Text>
            </Alert>
          )}
          <Button
            mt="sm"
            leftSection={<BadgeCheck size={16} />}
            loading={busy}
            disabled={key.trim() === ''}
            onClick={() => void activate()}
          >
            Activate
          </Button>
        </div>
      </Stack>
    </Card>
  )
}

/**
 * THE SETTINGS SCREEN RENDERS ITSELF.
 *
 * There is not one hand-written form field below. Every control comes from the declaration in
 * src/shared/settings-registry.ts — key, type, default, label, help, group, validation.
 *
 * That is the whole point. The owner asked for "as much as possible configurable", and the only way
 * that stays true a year from now is if adding a knob costs one line in one file, rather than another
 * field, another handler, another default and another place to forget.
 *
 * ── AND IT NAVIGATES ITSELF ─────────────────────────────────────────────────────────────────────────
 * The section list is built from SETTING_GROUPS, so a new group appears in the sidebar the moment it is
 * declared. A hand-written nav would be the same trap the hand-written form fields were: a second place
 * to remember, and the one that gets forgotten.
 */

/**
 * The one section that is NOT a settings group. "Close the month" is an ACT, not a knob, so it cannot
 * come from the registry — but it belongs on this screen, and it belongs in this list. The sentinel is
 * prefixed so it can never collide with a real group key.
 */
const PERIODS_SECTION = '__periods'
/** Owner-only how-to — not a setting. English + Urdu usage guide for running the shop. */
const GUIDE_SECTION = '__guide'

/**
 * ONE SECTION'S WORTH OF SCREEN. Rendered by both layouts — the sidebar one and the narrow dropdown one
 * — so the two can never drift into showing different things.
 */
function SettingsPanel({
  section,
  grouped,
  settings,
  currencySymbol,
  readOnly,
  isOwner,
  license,
  onActivated,
  onSave
}: {
  section: string
  grouped: Array<{ group: string; items: SettingDef[] }>
  settings: Record<string, unknown>
  currencySymbol: string
  readOnly: boolean
  isOwner: boolean
  license: LicenseState
  onActivated: (state: AppState) => void
  onSave: (key: string, value: unknown) => Promise<void>
}): React.JSX.Element | null {
  // The licence panel — the ONE place a lapsed shop renews. NOT gated by readOnly (activate is the way
  // out of read-only). Owner-only as a courtesy; main enforces it anyway.
  if (section === LICENCE_SECTION) {
    return isOwner ? <LicencePanel license={license} onActivated={onActivated} /> : null
  }

  if (section === UPDATES_SECTION) {
    return <UpdatesPanel />
  }

  /* ── CLOSING THE MONTH ──────────────────────────────────────────────────────
     Not a setting — it is an ACT, and an audited one, so it does not come from
     the registry and must not. It lives on this screen because closing the books
     is the owner's job ('period.manage').

     Owner-only here is a COURTESY, exactly like `ownerOnly` on a field: MAIN
     enforces the permission and refuses a non-owner's lock with a plain sentence
     whether or not this panel was ever drawn (CLAUDE.md §4). */
  if (section === PERIODS_SECTION) {
    return isOwner ? <Periods readOnly={readOnly} /> : null
  }

  if (section === GUIDE_SECTION) {
    return isOwner ? <UsageGuidePanel /> : null
  }

  const found = grouped.find((g) => g.group === section)
  if (!found) return null

  return (
    <Card withBorder padding="lg">
      <Text fw={600} mb="md">
        {GROUP_LABEL[found.group as keyof typeof GROUP_LABEL]}
      </Text>

      <Stack gap="md">
        {found.items.map((def) => (
          <SettingField
            key={def.key}
            def={def}
            value={settings[def.key]}
            currencySymbol={currencySymbol}
            disabled={readOnly || (def.ownerOnly === true && !isOwner)}
            onSave={onSave}
          />
        ))}

        {/* WHERE backups go cannot be a registry field — picking a folder needs a native OS dialog,
            which no declarative text/number/select can express. It belongs on this screen all the
            same: a shop looked in Settings → Backup, saw only the two reminder toggles, and concluded
            the app could not choose a folder. It always could; the only button was on Overview. */}
        {found.group === 'backup' && <BackupPanel readOnly={readOnly} />}
      </Stack>
    </Card>
  )
}

export function SettingsSection({
  readOnly,
  isOwner,
  license,
  onActivated
}: {
  readOnly: boolean
  isOwner: boolean
  license: LicenseState
  onActivated: (state: AppState) => void
}): React.JSX.Element {
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null)
  const { setColorScheme } = useMantineColorScheme()
  const { t, setLang } = useI18n()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const result = await window.pos.settings.getAll()
      if (!cancelled && result.ok) setSettings(result.data)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function save(key: string, value: unknown): Promise<void> {
    const result = await window.pos.settings.set({ key, value })

    if (result.ok) {
      setSettings(result.data)

      // Appearance is the one setting you must SEE take effect — saving "Dark" and staying white
      // reads as a broken switch. Every other knob here changes a number the next sale will use;
      // this one changes the screen you are looking at, so apply it on the spot.
      if (key === 'ui.colorScheme') setColorScheme(value as MantineColorScheme)
      // Language too — the till labels flip immediately, not on next launch.
      if (key === 'shop.language' && (value === 'en' || value === 'ur')) setLang(value as Lang)

      notifications.show({ color: 'teal', title: t('common.saved'), message: key, autoClose: 1500 })
    } else {
      // The message comes from the registry's own validation, so it already reads like a sentence.
      notifications.show({ color: 'red', title: 'Not saved', message: result.error.userMessage })
    }
  }

  const grouped = useMemo(() => {
    return SETTING_GROUPS.map((group) => ({
      group,
      items: SETTINGS.filter((s) => s.group === group)
    })).filter((g) => g.items.length > 0)
  }, [])

  /**
   * WHICH SECTION IS OPEN. One at a time — see the note on the layout below.
   *
   * It is NOT a setting and NOT persisted: "where was I in Settings" is not a shop's preference, it is
   * this minute's context, and restoring it a week later would be a surprise rather than a courtesy.
   * The first group is the landing spot because `shop` is what a new shop fills in first.
   */
  const [section, setSection] = useState<string>(SETTING_GROUPS[0])

  if (!settings) {
    return (
      <Stack gap="md">
        <Skeleton height={30} width={200} />
        <Group align="flex-start" gap="lg" wrap="nowrap">
          <Skeleton height={320} width={220} />
          <Skeleton height={320} style={{ flex: 1, maxWidth: 760 }} />
        </Group>
      </Stack>
    )
  }

  const currencySymbol = (settings['currency.symbol'] as string) ?? 'Rs'

  return (
    // No maw here any more: the 760px belongs to the PANEL, not the page — the sidebar sits beside it.
    <Stack gap="lg">
      <div>
        <Title order={2}>{t('settings.title')}</Title>
        <Text c="dimmed" size="sm" mt={4}>
          {t('settings.intro')}
        </Text>
      </div>

      {readOnly && (
        <Alert color="orange" icon={<TriangleAlert size={18} />}>
          Your licence has expired, so settings cannot be changed. You can still view and export
          everything.
        </Alert>
      )}

      {/* ── ONE SECTION AT A TIME, DOWN THE SIDE ──────────────────────────────
          Every group used to be stacked in one column, so 34 settings across 12
          sections were one long scroll: the owner hunted for the discount limit
          by dragging a scrollbar past the printer and the backup schedule.

          A SIDEBAR rather than tabs across the top, for one reason: there are
          twelve sections and they are growing (the registry is designed to grow —
          adding a knob is one line in one file). Twelve tabs wrap onto a second
          row and stop looking like tabs; twelve rows down the side are just a
          list, and the app already reads left-to-right from a nav. It also means
          a new group appears here automatically, which is the whole point of the
          screen rendering itself.

          It collapses to a full-width dropdown on a narrow window — a sidebar
          that eats half a 1024px laptop is worse than the scroll it replaced. */}
      <Group align="flex-start" gap="lg" wrap="nowrap" visibleFrom="sm">
        <Card withBorder padding="xs" w={220} style={{ flexShrink: 0 }}>
          <Stack gap={2}>
            {grouped.map(({ group }) => (
              <NavLink
                key={group}
                active={section === group}
                label={GROUP_LABEL[group]}
                onClick={() => setSection(group)}
                style={{ borderRadius: 'var(--mantine-radius-sm)' }}
              />
            ))}
            <NavLink
              active={section === UPDATES_SECTION}
              label={t('settings.updates')}
              leftSection={<CloudDownload size={16} />}
              onClick={() => setSection(UPDATES_SECTION)}
              style={{ borderRadius: 'var(--mantine-radius-sm)' }}
            />
            {isOwner && (
              <>
                <NavLink
                  active={section === GUIDE_SECTION}
                  label={t('settings.guide')}
                  leftSection={<BookOpen size={16} />}
                  onClick={() => setSection(GUIDE_SECTION)}
                  style={{ borderRadius: 'var(--mantine-radius-sm)' }}
                />
                <NavLink
                  active={section === PERIODS_SECTION}
                  label={t('settings.periods')}
                  leftSection={<Lock size={16} />}
                  onClick={() => setSection(PERIODS_SECTION)}
                  style={{ borderRadius: 'var(--mantine-radius-sm)' }}
                />
                <NavLink
                  active={section === LICENCE_SECTION}
                  label={t('settings.licence')}
                  leftSection={<KeyRound size={16} />}
                  onClick={() => setSection(LICENCE_SECTION)}
                  style={{ borderRadius: 'var(--mantine-radius-sm)' }}
                />
              </>
            )}
          </Stack>
        </Card>

        <div style={{ flex: 1, maxWidth: 760 }}>
          <SettingsPanel
            section={section}
            grouped={grouped}
            settings={settings}
            currencySymbol={currencySymbol}
            readOnly={readOnly}
            isOwner={isOwner}
            license={license}
            onActivated={onActivated}
            onSave={save}
          />
        </div>
      </Group>

      {/* The same thing on a narrow window: the list becomes a dropdown. */}
      <Stack gap="lg" hiddenFrom="sm">
        <Select
          label="Section"
          value={section}
          onChange={(value) => value && setSection(value)}
          data={[
            ...grouped.map(({ group }) => ({ value: group, label: GROUP_LABEL[group] })),
            { value: UPDATES_SECTION, label: t('settings.updates') },
            ...(isOwner
              ? [
                  { value: GUIDE_SECTION, label: t('settings.guide') },
                  { value: PERIODS_SECTION, label: t('settings.periods') },
                  { value: LICENCE_SECTION, label: t('settings.licence') }
                ]
              : [])
          ]}
          allowDeselect={false}
        />
        <SettingsPanel
          section={section}
          grouped={grouped}
          settings={settings}
          currencySymbol={currencySymbol}
          readOnly={readOnly}
          isOwner={isOwner}
          license={license}
          onActivated={onActivated}
          onSave={save}
        />
      </Stack>
    </Stack>
  )
}

/** Zebra / Eltron / similar — for the label-printer slot, not A4 invoices. */
function looksLikeLabelPrinter(name: string): boolean {
  return /zebra|eltron|lp[\s_-]?28|zd\d|zt\d|gk\d|gx\d|zdesigner|label/i.test(name)
}

/**
 * PRINTER PICKER — the OS list, not a typed name.
 *
 * Typing `Zebra_LP2824` wrong is how labels silently fail. Main already exposes `listPrinters`;
 * this field loads that list, lets the owner tap one, and when the setting is still empty it
 * auto-picks the obvious printer (Zebra → label slot; anything else → receipt slot).
 */
function PrinterPickerField({
  def,
  value,
  disabled,
  onSave,
  role
}: {
  def: SettingDef
  value: unknown
  disabled: boolean
  onSave: (key: string, value: unknown) => Promise<void>
  /** Which slot this field fills — drives the auto-pick rule. */
  role: 'receipt' | 'label'
}): React.JSX.Element {
  const current = String(value ?? '')
  const [printers, setPrinters] = useState<PrinterInfo[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const load = async (autoPick: boolean): Promise<void> => {
    setLoading(true)
    setLoadError(null)
    const result = await window.pos.printing.listPrinters()
    setLoading(false)
    if (!result.ok) {
      setLoadError(result.error.userMessage)
      setPrinters([])
      return
    }
    setPrinters(result.data)

    // Auto-fill only when the setting is still blank — never overwrite a choice the owner made.
    if (!autoPick || current.trim() !== '' || disabled) return

    const match =
      role === 'label'
        ? result.data.find((p) => looksLikeLabelPrinter(p.name) || looksLikeLabelPrinter(p.displayName))
        : result.data.find((p) => !looksLikeLabelPrinter(p.name) && !looksLikeLabelPrinter(p.displayName))

    if (match) {
      void onSave(def.key, match.name)
      notifications.show({
        color: 'teal',
        icon: <Printer size={16} />,
        title: role === 'label' ? 'Label printer found' : 'Receipt printer found',
        message: `Using ${match.displayName || match.name}. Change it here any time.`,
        autoClose: 4000
      })
    }
  }

  useEffect(() => {
    void load(true)
    // Only on mount for this field — refreshing is a button.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot + explicit refresh
  }, [def.key])

  const options = useMemo(() => {
    const blank =
      role === 'label'
        ? { value: '', label: 'None — save labels as PDF' }
        : { value: '', label: 'Ask each time (print window)' }
    const fromOs = (printers ?? []).map((p) => ({
      value: p.name,
      label: p.displayName && p.displayName !== p.name ? `${p.displayName} (${p.name})` : p.name
    }))
    // Keep a saved name visible even if the printer was unplugged this session.
    if (current !== '' && !fromOs.some((o) => o.value === current)) {
      fromOs.unshift({ value: current, label: `${current} (not found right now)` })
    }
    return [blank, ...fromOs]
  }, [printers, current, role])

  return (
    <div>
      <Group align="flex-end" gap="xs" wrap="nowrap">
        <Select
          style={{ flex: 1 }}
          label={def.label}
          description={def.help}
          data={options}
          value={current}
          disabled={disabled || loading}
          searchable
          allowDeselect={false}
          placeholder={loading ? 'Looking for printers…' : 'Choose a printer'}
          onChange={(next) => {
            if (next == null) return
            void onSave(def.key, next)
          }}
        />
        <Tooltip label="Refresh the list from this computer">
          <ActionIcon
            variant="default"
            size="lg"
            aria-label="Refresh printers"
            disabled={disabled || loading}
            onClick={() => void load(false)}
            mb={1}
          >
            <RefreshCw size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {loadError && (
        <Text size="xs" c="red" mt={4}>
          {loadError}
        </Text>
      )}
      {!loading && printers !== null && printers.length === 0 && (
        <Text size="xs" c="dimmed" mt={4}>
          No printers found yet. Plug one in (or add it in System Settings → Printers), then tap refresh.
        </Text>
      )}
    </div>
  )
}

function SettingField({
  def,
  value,
  currencySymbol,
  disabled,
  onSave
}: {
  def: SettingDef
  value: unknown
  currencySymbol: string
  disabled: boolean
  onSave: (key: string, value: unknown) => Promise<void>
}): React.JSX.Element {
  const label = (
    <Group gap={6}>
      <span>{def.label}</span>
      {def.ownerOnly && <Lock size={12} />}
    </Group>
  )

  // Printer names come from the OS — never typed. (A mistyped Zebra name is a silent no-print.)
  if (def.key === 'printer.name') {
    return (
      <div>
        <PrinterPickerField
          def={def}
          value={value}
          disabled={disabled}
          onSave={onSave}
          role="receipt"
        />
        {def.warning && (
          <Alert color="yellow" icon={<TriangleAlert size={16} />} mt="xs" p="xs">
            <Text size="xs">{def.warning}</Text>
          </Alert>
        )}
      </div>
    )
  }
  if (def.key === 'labels.printerName') {
    return (
      <div>
        <PrinterPickerField
          def={def}
          value={value}
          disabled={disabled}
          onSave={onSave}
          role="label"
        />
        {def.warning && (
          <Alert color="yellow" icon={<TriangleAlert size={16} />} mt="xs" p="xs">
            <Text size="xs">{def.warning}</Text>
          </Alert>
        )}
      </div>
    )
  }

  const field = ((): React.JSX.Element => {
    switch (def.type) {
      case 'boolean':
        return (
          <Switch
            label={def.label}
            description={def.help}
            checked={Boolean(value)}
            disabled={disabled}
            onChange={(event) => void onSave(def.key, event.currentTarget.checked)}
          />
        )

      case 'select':
        return (
          <Select
            label={label}
            description={def.help}
            data={def.options ?? []}
            value={String(value ?? '')}
            disabled={disabled}
            allowDeselect={false}
            onChange={(next) => {
              if (next == null) return
              // A numeric select (the fiscal-year month) must go back as a NUMBER, not the string
              // the <Select> hands us — the registry validates whole numbers, and "7" is not 7.
              const asNumber = Number(next)
              const original = def.default
              void onSave(def.key, typeof original === 'number' ? asNumber : next)
            }}
          />
        )

      case 'percent':
        return (
          <NumberInput
            label={label}
            description={def.help}
            suffix=" %"
            defaultValue={(Number(value) || 0) / 100}
            min={(def.min ?? 0) / 100}
            max={(def.max ?? 10_000) / 100}
            decimalScale={2}
            disabled={disabled}
            onBlur={(event) => {
              const percent = Number(String(event.currentTarget.value).replace(/[^\d.-]/g, ''))
              if (!Number.isFinite(percent)) return
              // Stored in BASIS POINTS — an integer. 17% -> 1700. Never a float.
              void onSave(def.key, Math.round(percent * 100))
            }}
          />
        )

      case 'money':
        return (
          <TextInput
            label={label}
            description={def.help}
            leftSection={
              <Text size="xs" c="dimmed">
                {currencySymbol}
              </Text>
            }
            defaultValue={formatMoney(Number(value) || 0, { grouping: false })}
            disabled={disabled}
            onBlur={(event) => {
              // Through parseMoney, like every other amount in the app — so a typed value becomes an
              // INTEGER number of paisa, and a value that will not convert exactly is refused rather
              // than rounded.
              const minor = parseMoney(event.currentTarget.value)
              if (minor == null) {
                notifications.show({
                  color: 'red',
                  title: 'Not saved',
                  message: `${def.label} must be an amount, like 500 or 500.50`
                })
                return
              }
              void onSave(def.key, minor)
            }}
          />
        )

      case 'number':
        return (
          <NumberInput
            label={label}
            description={def.help}
            defaultValue={Number(value) || 0}
            min={def.min}
            max={def.max}
            allowDecimal={false}
            disabled={disabled}
            onBlur={(event) => {
              const n = Number(String(event.currentTarget.value).replace(/[^\d-]/g, ''))
              if (!Number.isSafeInteger(n)) return
              void onSave(def.key, n)
            }}
          />
        )

      case 'textarea':
        return (
          <Textarea
            label={label}
            description={def.help}
            defaultValue={String(value ?? '')}
            disabled={disabled}
            autosize
            minRows={3}
            maxRows={10}
            onBlur={(event) => void onSave(def.key, event.currentTarget.value)}
          />
        )

      case 'image': {
        // The logo is stored as a data: URI so it prints offline with no network fetch (CLAUDE.md §5).
        // We read the chosen file in the renderer, cap it, and save the base64 string like any setting.
        const current = String(value ?? '')
        const pick = (file: File | null): void => {
          if (!file) return
          if (file.size > 512 * 1024) {
            notifications.show({
              color: 'red',
              title: 'That image is too large',
              message: 'Please choose a logo under 500 KB — a small PNG or JPG prints best.'
            })
            return
          }
          const reader = new FileReader()
          reader.onload = () => void onSave(def.key, String(reader.result))
          reader.readAsDataURL(file)
        }
        return (
          <div>
            <Text size="sm" fw={500}>
              {label}
            </Text>
            {def.help && (
              <Text size="xs" c="dimmed" mb={6}>
                {def.help}
              </Text>
            )}
            {current !== '' && (
              <Image src={current} alt="Shop logo" h={64} w="auto" fit="contain" mb="xs" />
            )}
            <Group gap="xs">
              <FileButton onChange={pick} accept="image/png,image/jpeg">
                {(props) => (
                  <Button
                    {...props}
                    variant="default"
                    size="xs"
                    leftSection={<Upload size={14} />}
                    disabled={disabled}
                  >
                    {current === '' ? 'Upload logo' : 'Change logo'}
                  </Button>
                )}
              </FileButton>
              {current !== '' && (
                <Button
                  variant="subtle"
                  color="red"
                  size="xs"
                  leftSection={<X size={14} />}
                  disabled={disabled}
                  onClick={() => void onSave(def.key, '')}
                >
                  Remove
                </Button>
              )}
            </Group>
          </div>
        )
      }

      case 'text':
      default:
        return (
          <TextInput
            label={label}
            description={def.help}
            defaultValue={String(value ?? '')}
            disabled={disabled}
            onBlur={(event) => void onSave(def.key, event.currentTarget.value)}
          />
        )
    }
  })()

  return (
    <div>
      {field}

      {/* A warning is declared in the registry only where getting it wrong costs real money — so it
          stays rare enough that people still read it. */}
      {def.warning && (
        <Alert color="yellow" icon={<TriangleAlert size={16} />} mt="xs" p="xs">
          <Text size="xs">{def.warning}</Text>
        </Alert>
      )}
    </div>
  )
}
