// Location every farmer is locked to. Users cannot change it from the app.
// Coordinates are the Roopnagar district headquarters and are sent as chat context.
const FIXED_FARMER_LOCATION = Object.freeze({
  state: 'punjab',
  district: 'roopnagar',
  latitude: 30.9664,
  longitude: 76.5331,
});

// Returns a plain copy of the farmer profile with the fixed state, district and coordinates.
// Block, village and KVK are cleared because they belonged to the previously chosen place.
function applyFixedFarmerLocation(farmerProfile) {
  if (!farmerProfile) {
    return farmerProfile;
  }
  const plain =
    typeof farmerProfile.toObject === 'function' ? farmerProfile.toObject() : farmerProfile;
  return {
    ...plain,
    state: FIXED_FARMER_LOCATION.state,
    district: FIXED_FARMER_LOCATION.district,
    blockName: '',
    villageName: '',
    nearestKVK: '',
    location: {
      latitude: FIXED_FARMER_LOCATION.latitude,
      longitude: FIXED_FARMER_LOCATION.longitude,
    },
  };
}

module.exports = { FIXED_FARMER_LOCATION, applyFixedFarmerLocation };
