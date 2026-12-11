import assert from "node:assert/strict";
import {
  LOSS_LABELS,
  mapExcelStatus,
  OPEN_PIPELINE_STAGES,
  SOURCE_LABELS,
  STAGE_CHANGE_ORDER,
  STAGE_COLORS,
  STAGE_HINTS,
  STAGE_LABELS,
  STAGE_ORDER,
  STAGE_ORDER_ALL,
} from "./labels";

assert.equal(STAGE_LABELS.QUALIFICATION, "En discussion");
assert.equal(STAGE_LABELS.GAGNE, "Client");
assert.equal(STAGE_LABELS.NEGOCIATION, "Devis envoyé");
assert.equal(STAGE_LABELS.DEVIS_ENVOYE, "Devis envoyé");
assert.equal(STAGE_LABELS.NOUVEAU, "À contacter");
assert.equal(STAGE_LABELS.CLOTURE, "Clôturé");

assert.ok(STAGE_HINTS.QUALIFICATION?.includes("Échange"));
assert.ok(!STAGE_HINTS.QUALIFICATION?.toLowerCase().includes("timing"));
assert.ok(STAGE_HINTS.CLOTURE?.includes("note obligatoire"));
assert.ok(!STAGE_ORDER.includes("NEGOCIATION"));
assert.equal(STAGE_ORDER.length, 8);
assert.equal(STAGE_ORDER[STAGE_ORDER.length - 1], "CLOTURE");
assert.equal(STAGE_CHANGE_ORDER[STAGE_CHANGE_ORDER.length - 1], "CLOTURE");
assert.equal(STAGE_ORDER_ALL[STAGE_ORDER_ALL.length - 1], "CLOTURE");
assert.notEqual(STAGE_COLORS.CLOTURE, STAGE_COLORS.PERDU);
assert.ok(OPEN_PIPELINE_STAGES.includes("NEGOCIATION"));
assert.ok(!OPEN_PIPELINE_STAGES.includes("GAGNE"));
assert.ok(!OPEN_PIPELINE_STAGES.includes("PERDU"));
assert.ok(!OPEN_PIPELINE_STAGES.includes("CLOTURE"));
assert.equal(mapExcelStatus("clôturé"), "CLOTURE");
assert.equal(mapExcelStatus("Cloture"), "CLOTURE");

assert.equal(LOSS_LABELS.TIMING, "Pas le bon moment");
assert.equal(LOSS_LABELS.NO_SHOW, "Absent au rendez-vous");
assert.ok(!Object.values(LOSS_LABELS).some((l) => /timing|no-show/i.test(l)));
assert.equal(SOURCE_LABELS.EMAIL, "E-mail");

console.log("labels.test.ts OK");
