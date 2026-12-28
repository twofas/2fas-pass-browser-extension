// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to undo the edit of one secret field: returns the item being edited with that field taken back from the
* stored item. Every other pending edit (name, URIs, other secret fields) is kept.
* @param {Function} Model - The model class of the item (Login, PaymentCard, Wifi, SecureNote).
* @param {Object} editedItem - The item being edited: a model instance or its plain object.
* @param {Object} originalItem - The stored item: a model instance or its plain object.
* @param {string} sifKey - The secret field to restore (e.g. 's_password').
* @return {Object} A new model instance.
*/
const restoreItemSif = (Model, editedItem, originalItem, sifKey) => {
  const editedData = typeof editedItem?.toJSON === 'function' ? editedItem.toJSON() : editedItem;
  const originalData = typeof originalItem?.toJSON === 'function' ? originalItem.toJSON() : originalItem;
  const restoredItem = new Model(editedData);

  restoredItem.setSifEncrypted([{ [sifKey]: originalData?.content?.[sifKey] }]);

  return restoredItem;
};

export default restoreItemSif;
