/** A date as `2026-11-02`, in UTC as the frontmatter's days are. */
export function isoDay(date: Date): string {
    return date.toISOString().slice(0, 10)
}
