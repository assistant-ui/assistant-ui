"use client";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/ui/base/table";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function TableDemo() {
  return (
    <div className={frame}>
      <div className="w-full max-w-xl">
        <Table>
          <TableCaption>Radius scale of the design system.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Token</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Applies to</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>
                <code>--radius-control</code>
              </TableCell>
              <TableCell>8px</TableCell>
              <TableCell>Buttons, inputs, menu items</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>
                <code>--radius-surface</code>
              </TableCell>
              <TableCell>10px</TableCell>
              <TableCell>Cards, popovers, panels</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>
                <code>--radius-xl</code>
              </TableCell>
              <TableCell>12px</TableCell>
              <TableCell>Dialogs, large surfaces</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>
                <code>--radius-thread</code>
              </TableCell>
              <TableCell>16px</TableCell>
              <TableCell>The chat viewport</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
