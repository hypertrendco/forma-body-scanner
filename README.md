# Forma

Forma is a browser-based 3D body scan journal. It stores scan geometry and measurements in IndexedDB on the device. The hosted app serves static assets and does not receive scans, photos, or journal entries. Demo scans are clearly labeled and kept in a separate workspace.

## Run locally

Requires Node.js 22.12 or later.

```sh
npm ci
npm test
npm run dev
```

For the production build, run `npm run build` and `npm start`. The server listens on `PORT` or 3000. Railway reads `railway.json` to build and start the project and checks `/health`.

## Record and compare scans

- **Import a mesh.** Use a full-body OBJ or STL, choose the vertical axis, and enter measured standing height. Adjust the chest, waist, and hip planes before saving. The viewer highlights the contours used.
- **Capture two photos.** On a phone, use the file pickers to capture a front and side photo. You can also choose existing images. Stand in fitted clothing against a contrasting, uniform background. Keep head and feet visible in both views and photograph from torso height with the camera level. Check the estimated contours before saving.
- **Enter tape measurements.** Use manual entry to record measurements without geometry. Weight is entered for every capture method.
- **Review trends.** Choose a metric and time window. Overlay scans from the same capture method in the 3D viewer. Export measurements to CSV or delete entries from Scan history.

Keep original mesh files and export any values you want to back up. Clearing browser data removes the local journal. A journal does not sync across devices or between the preview and Railway domains.

## Measurement methods

**Imported mesh.** The app places the lowest vertex at zero and normalizes the mesh to its bounding-box height. It intersects its triangles with each horizontal plane, joins segment endpoints within a small tolerance, and uses the largest closed loop's perimeter. The result is scaled by entered standing height. Extra contours or open edges trigger a review message. Connected arms, loose clothing, incomplete head or feet, and perspective or axis errors can bias the measurements. Overlays use a shared bounding-box center and normalized height. They show visual differences and do not establish anatomical registration.

**Two photos.** Forma estimates a uniform background color from the edges of each image and extracts the largest connected contrasting silhouette. It normalizes each silhouette by its pixel height, then samples front widths and side depths to create elliptical cross-sections of the torso. This is a low-cost anthropometric estimate. The app discards the photos after processing. The scan cannot recover local concavities or reliably correct perspective, limb overlap, or background artefacts. An apparent difference is worth checking with a repeat scan and a tape measure.

**Health context.** The app shows waist-to-height ratio and, with recorded weight, BMI. Use tape-verified measurements and the appropriate anatomical landmark for screening. Appropriate interpretation depends on age and clinical context. Shape, BMI, and waist-to-height ratio alone cannot diagnose a condition or determine body fat or muscle mass. [NICE guidance](https://www.nice.org.uk/guidance/ng246/chapter/Recommendations) · [CDC BMI guidance](https://www.cdc.gov/bmi/about/index.html)

## Advanced methods to evaluate next

| Feature | Approach | Validation needed |
| --- | --- | --- |
| Guided multi-view capture | Use camera pose and silhouette checks, followed by multi-view reconstruction. Compare with depth-sensor capture where supported. | Verify scale and shape against a reference scanner across clothing, devices, poses, and body shapes. |
| Regional shape change | Register repeated meshes using anatomical landmarks and estimate circumference curves, sectional area, or volume of closed, consistently segmented regions. | Report agreement and repeatability by region. Use a common scale and reject poor alignment or uncapped segments. |
| Repeatability feedback | Capture multiple scans in one session and use their spread to show measurement uncertainty. | Report bias and limits of agreement against standardized tape measurements, and measure same-day and between-day repeatability. |
| Posture and asymmetry | Estimate landmark positions in a standardized stance and track differences over time. | Test landmark error, pose sensitivity, and repeatability across operators before offering interpretation. |
| Body composition research | Evaluate whether validated models can estimate composition in a clearly defined population using scan measurements and other inputs. | Compare against an appropriate reference such as DXA, check subgroup error and external calibration, and publish uncertainty before showing estimates. |

Vilog supplied the product reference for a longitudinal 3D scan journal and synchronized visual comparisons. Forma uses an original web UI with mesh imports, a two-photo torso estimate, and calculated circumference trends. [Vilog](https://vilog.hangilsoft.com/en/)
