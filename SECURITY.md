# Release security

Use a pull request for changes to this public app. Keep the release check and any functional checks green before merging. The **Release hygiene** job logs GitHub's workflow actor, rerun initiator, PR opener and checked revision. Review those fields alongside the PR timeline. The marks identify the account or automation GitHub saw, not necessarily the human at its keyboard. A commit's author name or email alone is not attribution.

The check reads all tracked filenames and supported text files in the checked-out tree, including checked-in website files. It rejects common private filenames and credential indicators without logging the matched value. It does not inspect binary archives, Git history or generated Pages artifacts, find every credential or prevent a direct push. GitHub-native secret scanning and push protection provide an additional layer; confirm their availability in repository settings. Do not bypass a real result: revoke the key and remove the value from anything that will be published.

Run it locally with `node tools/release-guard.cjs`. Keep personal progress backups, private documents and service credentials outside the repository. Treat database permissions, sign-in, checkout and AI writes as separate security reviews if this app ever adds them. Never test these against a live user's data.

The workflow uses the read-only repository permission and commits pinned to the exact GitHub Action revisions it uses. To update one, verify the upstream release and change the SHA, then rerun CI.
