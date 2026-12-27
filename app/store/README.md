# Store materials, version 1.0

| File | For |
|---|---|
| [listing.es.md](listing.es.md), [listing.en.md](listing.en.md) | Names, descriptions and keywords, ready to paste |
| [screenshots.md](screenshots.md) | Which pictures to take, with captions and alt text |
| [answers.md](answers.md) | Privacy, data safety, age and other store questions |
| [review-notes.md](review-notes.md) | What to tell the people who review the app |
| [pages/](pages/) | Drafts of the privacy policy and terms of use |

## Before submitting

1. Read the policy and terms, fill in the names marked `[[…]]` at the top of
   `scripts/build-legal.mjs`, then run `node scripts/build-legal.mjs --publish`.
   It refuses while any are left. The app and both listings link to these pages.
2. Turn alerts on (`worker/README.md`), and see one arrive on a real iPhone and
   a real Android phone.
3. Take the screenshots from the version being submitted.
4. Google: a personal account made after 13 November 2023 needs a closed test
   with at least 12 people opted in for 14 days in a row before it can publish.
   Start this early. The account costs US$25, once.

Category: Navigation, then Travel, on the App Store. Maps & Navigation on
Google Play. Price: free.

## Known issue in the iPhone build

The Release build still carries "Expo Dev Launcher uses the local network…", a
permission text meant only for development. Expo's own clean-up step runs before
the file it cleans is written. Nothing asks for that permission, but a reviewer
could see the text. Fix it before the build that goes to Apple, and check
`Info.plist` for `NSLocalNetworkUsageDescription`.
