---
"@assistant-ui/react": patch
---

`BranchPickerPrimitive.Previous` and `BranchPickerPrimitive.Next` keep keyboard focus after a branch switch: a keyboard or assistive-technology activation moves focus to the same control in the message that replaces the old one, or to the other picker button when that control is disabled on the first or last branch, instead of dropping it to the page. Pointer activation keeps its existing focus behavior.
