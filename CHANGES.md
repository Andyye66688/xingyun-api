# Modifications Notice (GNU AGPL v3.0 Section 5(a) & Section 7(c))

This repository is a modified version of **[QuantumNous/new-api](https://github.com/QuantumNous/new-api)**, licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**.
All original copyright notices, [LICENSE](./LICENSE), [NOTICE](./NOTICE), and [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md) remain intact.

> Original Attribution (preserved per `NOTICE` / AGPL-3.0 Section 7(b)):
> "Frontend design and development by New API contributors."
> Upstream project: https://github.com/QuantumNous/new-api

## Summary of Modifications (Date: 2026-12-20)

- **Security & Compliance Middleware**:
  - Added built-in SVG arithmetic anti-bot CAPTCHA (`GET /api/captcha`, `BuiltinCaptchaEnabled`, `middleware/builtin-captcha.go`, frontend widget & admin toggle).
  - Added request content safety filtering middleware (`middleware/content-safety.go`, `setting/system_setting/content_safety.go`, admin settings UI) across chat, image, video, and task relay routes.
- **Image Studio & Manual Fulfillment Routing**:
  - Added manual image fulfillment channel type (`ChannelTypeManualImage = 64`), admin delivery/refund workflow (`controller/manual_image_task.go`), and automatic Image Studio routing (`Seedream` / `GPT-Image` / `Midjourney` -> manual delivery channel; other models -> standard API channel).
- **Video Studio, Model Square & Currency UX**:
  - Added/customized AI Image Studio, AI Video Studio, Infinite Canvas workflow, Model Square dynamic billing breakdown & sorting, and consistent custom quota currency symbol display across views.
- **Landing, Auth & Legal Views**:
  - Customized public showcase, auth layout, User Agreement & Privacy Policy consent flow, and footer/about AGPL-3.0 disclosures.

## Corresponding Source Access (AGPL-3.0 Section 13)

Anyone interacting with a deployed instance of this modified software over a computer network may obtain the complete Corresponding Source free of charge under the terms of GNU AGPL-3.0 from the operator's public source repository linked on the site's About / Footer page.
