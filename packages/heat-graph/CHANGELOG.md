# heat-graph

## 0.0.32

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.31

### Patch Changes

- [#11600](https://github.com/assistant-ui/assistant-ui/pull/11600) [`f069639`](https://github.com/assistant-ui/assistant-ui/commit/f069639acad6b53ba394f5ae73ad3a51bcd5e35b) - fix(heat-graph): a NaN or -Infinity count no longer erases a valid count for the same day ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.0.30

### Patch Changes

- [#11598](https://github.com/assistant-ui/assistant-ui/pull/11598) [`8ec73dd`](https://github.com/assistant-ui/assistant-ui/commit/8ec73dd4332c4edf462a15093d88c5431977605a) - fix(heat-graph): a fractional, non-positive, or non-finite level count no longer produces fractional, negative, or NaN levels ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11585](https://github.com/assistant-ui/assistant-ui/pull/11585) [`2f8e1b0`](https://github.com/assistant-ui/assistant-ui/commit/2f8e1b0b89a85da8fb5ea93fc500f275df5ed679) - fix(heat-graph): nonexistent calendar dates no longer roll onto a real day ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11594](https://github.com/assistant-ui/assistant-ui/pull/11594) [`36db373`](https://github.com/assistant-ui/assistant-ui/commit/36db37338fb17fdc41337635708d0115bcded028) - fix(heat-graph): non-finite counts no longer produce NaN levels or flatten the scale ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.29

### Patch Changes

- [#11435](https://github.com/assistant-ui/assistant-ui/pull/11435) [`bb9cee8`](https://github.com/assistant-ui/assistant-ui/commit/bb9cee8cd6f92bc2efbe7fe3e3d876066c0b68e2) - `HeatGraph.Root` now limits the date range to the ten years (3,660 days) that end at `end`, so a `start` and `end` read from a tool result or a persisted thread cannot request millions of cells and run the page out of memory. A `start` earlier than that limit is moved forward to it. ([@Yonom](https://github.com/Yonom))

## 0.0.28

### Patch Changes

- [#11322](https://github.com/assistant-ui/assistant-ui/pull/11322) [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.27

### Patch Changes

- [#11199](https://github.com/assistant-ui/assistant-ui/pull/11199) [`8d723de`](https://github.com/assistant-ui/assistant-ui/commit/8d723defa469d079d663c59bff58bb5d703b8f82) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.26

### Patch Changes

- [#9869](https://github.com/assistant-ui/assistant-ui/pull/9869) [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.25

### Patch Changes

- [#9755](https://github.com/assistant-ui/assistant-ui/pull/9755) [`9bbb2d2`](https://github.com/assistant-ui/assistant-ui/commit/9bbb2d24d6ebf9082dd744943cbd5f85c9241525) - An omitted `end` no longer reads the clock during render: the server render and hydration end the graph at the latest data date, and it moves to today right after mount. ([@okisdev](https://github.com/okisdev))

- [#9452](https://github.com/assistant-ui/assistant-ui/pull/9452) [`09a8380`](https://github.com/assistant-ui/assistant-ui/commit/09a8380db8038284a2bbd4f5e72f4ff06d82a870) - `HeatGraph.Tooltip` now throws when rendered outside `HeatGraph.Root`, matching the other parts ([@gilsmt](https://github.com/gilsmt))

## 0.0.24

### Patch Changes

- [#8833](https://github.com/assistant-ui/assistant-ui/pull/8833) [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.23

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.22

### Patch Changes

- [#8638](https://github.com/assistant-ui/assistant-ui/pull/8638) [`d424f50`](https://github.com/assistant-ui/assistant-ui/commit/d424f507faf065f0cd29582e9c110be821581547) - fix: render heat-graph's contexts through `.Provider` so `Root` works on React 18 ([@bnb](https://github.com/bnb))

## 0.0.21

### Patch Changes

- [#7927](https://github.com/assistant-ui/assistant-ui/pull/7927) [`e8477bf`](https://github.com/assistant-ui/assistant-ui/commit/e8477bf27101bfc2aca1da6b7c9fce4003c509c2) - fix(heat-graph): keep the last day of the range in a midnight-DST timezone ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.20

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.19

### Patch Changes

- [#7334](https://github.com/assistant-ui/assistant-ui/pull/7334) [`b6fabc0`](https://github.com/assistant-ui/assistant-ui/commit/b6fabc015cd0881f67f8cdf8d2fe3894f998b677) - fix: accept full ISO timestamps in heat graph date inputs ([@Kinfe123](https://github.com/Kinfe123))

- [#7247](https://github.com/assistant-ui/assistant-ui/pull/7247) [`b23c505`](https://github.com/assistant-ui/assistant-ui/commit/b23c50501cb03a40d6b72201ee04b9ce08bd9663) - fix: preserve tooltip behavior when cells define hover handlers ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.18

### Patch Changes

- [#6993](https://github.com/assistant-ui/assistant-ui/pull/6993) [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.17

### Patch Changes

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.16

### Patch Changes

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.15

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.14

### Patch Changes

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.13

### Patch Changes

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.12

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.11

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.10

### Patch Changes

- [#4151](https://github.com/assistant-ui/assistant-ui/pull/4151) [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3) - chore: drop stale `biome-ignore` pragmas now that the repo lints with oxlint ([@okisdev](https://github.com/okisdev))

## 0.0.9

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.8

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.7

### Patch Changes

- [#3909](https://github.com/assistant-ui/assistant-ui/pull/3909) [`005f83f`](https://github.com/assistant-ui/assistant-ui/commit/005f83f3ebfb94b3a9d7c34bc7d2a71bbaf63a9e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.6

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.5

### Patch Changes

- c988db8: chore: update dependencies

## 0.0.4

### Patch Changes

- bdce66f: chore: update dependencies
- 209ae81: chore: remove aui-source export condition from package.json exports

## 0.0.3

### Patch Changes

- 52403c3: chore: update dependencies

## 0.0.2

### Patch Changes

- 736344c: chore: update dependencies
- c71cb58: chore: update dependencies

## 0.0.1

### Patch Changes

- 349f3c7: chore: update deps
