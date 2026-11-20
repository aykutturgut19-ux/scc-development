# SCC Design Contract

This is the initial local DESIGN.md integration for the isolated SCC dashboard.
It does not claim to install or execute the upstream Awesome DESIGN.md repository.

## Product invariants
- Preserve the live V5 deployment, CRM source records, and authentication.
- Mobile-first; responsive layout without horizontal overflow at 320px.
- Accessible keyboard focus on actionable controls; respect reduced-motion settings.
- Keep dashboard map readable, with factory labels legible and not clipped.
- Never render API keys, customer private notes, contact details, or telemetry payloads into UI logs.
- Avoid paid API dependencies and new recurring hosting costs.
- All changes must be tested in isolated branches and preview deployments before release.

## Review checklist
- [ ] Keyboard focus and reduced motion
- [ ] Mobile layout and touch targets
- [ ] No production secrets in source
- [ ] Map labels and dashboard KPI accuracy
- [ ] Zero paid service assumptions
