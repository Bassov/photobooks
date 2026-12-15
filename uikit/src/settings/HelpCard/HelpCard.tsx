import type { ReactNode } from "react"
import { CopyBlock } from "../CopyBlock/CopyBlock"
import { OutLink } from "../OutLink/OutLink"
import { SettingsCard } from "../SettingsCard/SettingsCard"
import { HOST } from "../hosting"
import "./HelpCard.css"

/** Cloudflare's own words stand in ink 600. */
const b = (words: string) => <b>{words}</b>

/** The five steps (Studio `_settings.js` `help`). */
const STEPS: readonly ReactNode[] = [
  <>
    In Cloudflare, open {b("R2 › Overview")} and create a bucket. Copy the {b("Account ID")} from Account details.
  </>,
  <>
    In the bucket, open {b("Settings › Custom Domains › Connect Domain")}. That address is your {b("Site address")}.
  </>,
  <>In {b("Settings › CORS Policy › Add CORS policy")}, paste this on the JSON tab:</>,
  <>
    In {b("R2 › Overview › API Tokens › Manage")}, create an {b("Account API token")} with{" "}
    {b("Object Read & Write")}, for this bucket only.
  </>,
  <>
    Type the {b("Access Key ID")} and the {b("Secret Access Key")} at the left. Cloudflare shows the secret once.
  </>,
]

/** How to get the keys (Designer spec rd-settings 3; hand-off 4.4; Studio kit.css `.is-help`, `.k-help`): the card
 *  at the right while keys are typed. `marked`: the step a failed check points at (3, the CORS policy), on
 *  `--fill`. `cors`: the policy step 3 copies (`corsOf(origin)`). */
export function HelpCard({ cors, marked = 0 }: { cors: string; marked?: number }) {
  const { title, link, href, copy, copied } = HOST.help
  return (
    <SettingsCard label={title} className="pk-set-help">
      <h3>{title}</h3>
      <ol>
        {STEPS.map((step, i) => (
          <li key={i} data-marked={marked === i + 1 || undefined}>
            <i>{i + 1}</i>
            {i === 2 ? (
              <div>
                <span>{step}</span>
                <CopyBlock text={cors} copy={copy} copied={copied} />
              </div>
            ) : (
              <span>{step}</span>
            )}
          </li>
        ))}
      </ol>
      <OutLink href={href}>{link}</OutLink>
    </SettingsCard>
  )
}
