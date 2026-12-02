# Company defaults

The values your organization uses in its deployment documents. Fill them in once, before you use the skill; the
session then pre-fills its questions with them (SKILL.md step 3), and the user confirms or changes each one. A value
still in `<angle brackets>` is not set: the session asks for it, with no default.

| Setting | Value |
|---|---|
| Package server | `<package server>` |
| Package folder on the package server | `<folder on the package server>\<PROJECT>\<RELEASE>` |
| How the guide writes the package location | `(<package server>) (<folder on the package server>\<PROJECT>\<RELEASE>\<FOLDER>)`, in bold |
| Preparer's local package folder | `<local package folder>\<PROJECT>` |
| Production install folders | `<install folder>\<PROJECT>\<COMPONENT>\<version>` |
| Business team: section III items A and B; agrees the test transactions | `<business team>` |
| Application team: section III items C and D (usually the developers) | `<application team>` |
| Infrastructure team: section III items E to H; servers, DNS, certificates and firewall in II and IV | `<infrastructure team>` |

In a build script, the teams go into `kit.iiiLabels({ business, application, infrastructure })` and into the owner
names in brackets; the package location goes into the steps and attachments.
