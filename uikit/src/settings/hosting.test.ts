import { describe, expect, it } from "vitest"
import * as sample from "./demo/hosting"
import {
  accountWords,
  checkedWords,
  corsOf,
  failedAt,
  HOST,
  runRows,
  SETUP,
  setUpWords,
  tokenLeftWords,
  waitingWords,
  why,
  WHYS,
} from "./hosting"

describe("settings hosting words", () => {
  it("holds no sample value: the times, the account, the domain and the token's name come from outside", () => {
    expect(HOST.kept).not.toHaveProperty("checked")
    expect(HOST.kept).not.toHaveProperty("setUp")
    expect(HOST.kept).not.toHaveProperty("failedAt")
    expect(HOST.kept).not.toHaveProperty("tokenLeft")
    expect(SETUP.one).not.toHaveProperty("result")
    expect(SETUP.stops.nozone).toHaveLength(2)
  })

  it("says the connected page's times and the setup token's name as the demo drew them", () => {
    expect(checkedWords("today at 14:02")).toBe("Checked today at 14:02")
    expect(setUpWords("a minute ago")).toBe("Set up a minute ago")
    expect(failedAt("a minute ago")).toBe("Checked a minute ago.")
    expect(tokenLeftWords("Polka setup")).toBe(
      "The setup token could not be deleted. Delete “Polka setup” in Cloudflare, under API Tokens.",
    )
  })

  it("names the account and the waiting domain in the setup's words", () => {
    expect(accountWords("Nora Vale")).toBe("Nora Vale’s account")
    expect(waitingWords("mybooks.org")).toBe("Waiting for nameservers: mybooks.org. It can take up to 24 hours.")
  })

  it("names the bucket in two of the six reasons", () => {
    const reasons = why("my-books")
    expect(Object.keys(reasons)).toEqual([...WHYS])
    expect(reasons.denied[0]).toBe("The key cannot write to “my-books”")
    expect(reasons.bucket[0]).toBe("There is no bucket “my-books” in this account")
    expect(reasons.key[0]).toBe("Cloudflare does not recognise the key")
  })

  it("sets the run's bucket in the code face and connects the site in row 3", () => {
    const rows = runRows("books.example.com", "pb-books-example-com")
    expect(rows).toHaveLength(6)
    expect(rows[0]).toEqual({ text: "Create the bucket ", code: "pb-books-example-com" })
    expect(rows[2]).toEqual({ text: "Connect books.example.com" })
    expect(rows.slice(1).every((row) => row.code === undefined)).toBe(true)
  })

  it("allows uploads from the origin given", () => {
    const policy = JSON.parse(corsOf("https://polka.example")) as unknown
    expect(policy).toEqual([
      {
        AllowedOrigins: ["https://polka.example"],
        AllowedMethods: ["GET", "HEAD", "PUT", "DELETE"],
        AllowedHeaders: ["*"],
        ExposeHeaders: ["ETag"],
        MaxAgeSeconds: 3600,
      },
    ])
  })

  it("lets the sample put its values in the same words", () => {
    expect(sample.SETUP.one.result).toBe("Nora Vale’s account")
    expect(sample.SETUP.stops.nozone[2]).toBe("Waiting for nameservers: mybooks.org. It can take up to 24 hours.")
    expect(sample.WHY.denied[0]).toBe("The key cannot write to “thailand-books”")
    expect(sample.runRows("photos.example.com")[0]?.code).toBe("pb-photos-example-com")
    expect(sample.CORS).toBe(`[{
  "AllowedOrigins": ["https://polka.example"],
  "AllowedMethods": ["GET", "HEAD", "PUT", "DELETE"],
  "AllowedHeaders": ["*"],
  "ExposeHeaders": ["ETag"],
  "MaxAgeSeconds": 3600
}]`)
  })

  it("dates the kept key a minute ago on the fresh page and after a failed re-check", () => {
    expect(sample.checkedWhen({ phase: "connected" })).toBe("today at 14:02")
    expect(sample.checkedWhen({ phase: "checking" })).toBe("today at 14:02")
    expect(sample.checkedWhen({ phase: "failed" })).toBe("a minute ago")
    expect(sample.checkedWhen({ phase: "connected", fresh: { tokenLeft: false } })).toBe("a minute ago")
  })
})
