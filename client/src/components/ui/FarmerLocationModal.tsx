/* eslint-disable @typescript-eslint/no-unused-vars */
import { useForm, Controller } from 'react-hook-form';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  OGDialog,
  OGDialogContent,
  OGDialogHeader,
  OGDialogTitle,
  Label,
  Input,
} from '@librechat/client';
import { dataService } from 'librechat-data-provider';
import type { IFarmerProfile } from 'librechat-data-provider';
import { useSaveFarmerProfileMutation } from '~/data-provider';
import useGeolocation from '~/hooks/useGeolocation';
import { useLocalize } from '~/hooks';
import { INDIAN_LANGUAGES, CROPS } from '~/utils/metaData';
import SearchableSelect from './SearchableSelect';
import SearchableMultiSelect from './SearchableMultiSelect';

type FarmerLocationForm = Omit<
  Partial<IFarmerProfile>,
  'age' | 'yearsOfExperience' | 'numberOfSmartphones' | 'landhold' | 'cropsCultivated'
> & {
  landhold?: string;
  age?: string;
  yearsOfExperience?: string;
  numberOfSmartphones?: string;
  cropsCultivated?: string;
  customState?: string;
  customDistrict?: string;
  customBlock?: string;
  customVillage?: string;
  customKVK?: string;
};

/** Every cascading location select (state/district/block/village/KVK) offers an "Other" choice
 *  whose free-text fallback lives in one of these paired fields — mirrors the full farmer
 *  profile registration form so a location missing from the fetched list can still be entered. */
const CUSTOM_FIELD_MAP: Record<
  string,
  { customField: string; labelKey: string; placeholderKey: string; validationKey: string }
> = {
  state: {
    customField: 'customState',
    labelKey: 'com_farmer_label_custom_state',
    placeholderKey: 'com_farmer_placeholder_custom_state',
    validationKey: 'com_farmer_validation_custom_state_required',
  },
  district: {
    customField: 'customDistrict',
    labelKey: 'com_farmer_label_custom_district',
    placeholderKey: 'com_farmer_placeholder_custom_district',
    validationKey: 'com_farmer_validation_custom_district_required',
  },
  blockName: {
    customField: 'customBlock',
    labelKey: 'com_farmer_label_custom_block',
    placeholderKey: 'com_farmer_placeholder_custom_block',
    validationKey: 'com_farmer_validation_custom_block_required',
  },
  villageName: {
    customField: 'customVillage',
    labelKey: 'com_farmer_label_custom_village',
    placeholderKey: 'com_farmer_placeholder_custom_village',
    validationKey: 'com_farmer_validation_custom_village_required',
  },
  nearestKVK: {
    customField: 'customKVK',
    labelKey: 'com_farmer_label_custom_kvk',
    placeholderKey: 'com_farmer_placeholder_custom_kvk',
    validationKey: 'com_farmer_validation_custom_kvk_required',
  },
};

const FarmerLocationModal = ({
  open,
  onOpenChange,
  onComplete,
  missingFields = [],
  initialData,
}: {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onComplete: () => void;
  missingFields?: string[];
  initialData?: Partial<IFarmerProfile>;
}) => {
  const localize = useLocalize();
  const otherOption = localize('com_farmer_option_other');
  const [submitError, setSubmitError] = useState('');
  // Only fetch states/districts/kvks when the user opens the dropdown, not on mount.
  const [statesQueryTriggered, setStatesQueryTriggered] = useState(false);
  const serverMissingFields = useMemo(
    () => missingFields.filter((field) => field !== 'cropsCultivated'),
    [missingFields],
  );

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    control,
    unregister,
    clearErrors,
    formState: { errors, isValid },
  } = useForm<FarmerLocationForm>({
    mode: 'onChange',
    shouldUnregister: true,
    defaultValues: {
      ...initialData,
      age: initialData?.age?.toString(),
      yearsOfExperience: initialData?.yearsOfExperience?.toString(),
      landhold: initialData?.landhold?.toString(),
      numberOfSmartphones: initialData?.numberOfSmartphones?.toString(),
      cropsCultivated: initialData?.cropsCultivated?.join(', '),
    },
  });

  useEffect(() => {
    const allFields: (keyof FarmerLocationForm)[] = [
      'farmerName',
      'age',
      'gender',
      'villageName',
      'blockName',
      'district',
      'state',
      'phoneNo',
      'languagePreference',
      'yearsOfExperience',
      'highestEducatedPerson',
      'numberOfSmartphones',
      'primaryCrop',
      'secondaryCrop',
      'landhold',
      'awarenessOfKCC',
      'usesAgriApps',
      'customState',
      'customDistrict',
      'customBlock',
      'customVillage',
      'nearestKVK',
      'customKVK',
    ];

    const fieldsToUnregister = allFields.filter((f) => !serverMissingFields.includes(f as string));

    fieldsToUnregister.forEach((f) => {
      unregister(f);
      clearErrors(f);
    });
  }, [serverMissingFields, unregister, clearErrors]);

  const watchedState = watch('state') || initialData?.state;
  const selectedState = watchedState;
  const watchedDistrict = watch('district') || initialData?.district;
  const selectedDistrict = watchedDistrict;
  const watchedBlock = watch('blockName') || initialData?.blockName;
  const selectedBlock = watchedBlock;
  const selectedCropsRaw = watch('cropsCultivated');
  const selectedCropsList = selectedCropsRaw
    ? String(selectedCropsRaw)
        .split(',')
        .map((crop) => crop.trim())
        .filter(Boolean)
    : [];

  const updateCropsCultivated = (selected: string[]) => {
    setValue('cropsCultivated', selected.join(', '), { shouldValidate: true });

    const primaryCrop = getValues('primaryCrop');
    const secondaryCrop = getValues('secondaryCrop');

    if (primaryCrop && !selected.includes(primaryCrop)) {
      setValue('primaryCrop', '', { shouldValidate: true });
    }
    if (secondaryCrop && !selected.includes(secondaryCrop)) {
      setValue('secondaryCrop', '', { shouldValidate: true });
    }
  };

  const removeSelectedCrop = (cropToRemove: string) => {
    updateCropsCultivated(selectedCropsList.filter((crop) => crop !== cropToRemove));
  };

  // Proxied through this server, which adds the review-system API key
  const baseUrl = '/api';

  const { data: statesList = [], refetch: refetchStates } = useQuery<
    { code: number | string; name: string }[]
  >({
    queryKey: ['states'],
    queryFn: async () => {
      try {
        const data = await dataService.getLocationStates(baseUrl);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Failed to fetch states', error);
        return [];
      }
    },
    enabled: false,
    staleTime: Infinity,
  });

  const triggerStatesQuery = useCallback(() => {
    if (!statesQueryTriggered) {
      setStatesQueryTriggered(true);
      refetchStates();
    }
  }, [statesQueryTriggered, refetchStates]);

  // "Other" always stays selectable once the dropdown has been opened, even if the states
  // API call fails or comes back empty — otherwise a location-data outage locks the whole
  // form (state gates district, which gates block/village/KVK).
  const stateOptions = !statesQueryTriggered
    ? []
    : statesList.length > 0
      ? [...statesList.map((s) => s.name), otherOption]
      : [otherOption];

  const stateObj = statesList.find((s) => s.name === selectedState);
  const { data: districtsList = [] } = useQuery<{ code: number | string; name: string }[]>({
    queryKey: ['districts', stateObj?.code, selectedState],
    queryFn: async () => {
      if (stateObj?.code === undefined) {
        return [];
      }
      try {
        const data = await dataService.getLocationDistricts(baseUrl, stateObj.code);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Failed to fetch districts', error);
        return [];
      }
    },
    enabled: !!selectedState && selectedState !== localize('com_farmer_option_other'),
    staleTime: Infinity,
  });

  const districtOptions =
    districtsList.length > 0 ? [...districtsList.map((d) => d.name), otherOption] : [otherOption];

  const distObj = districtsList.find((d) => d.name === selectedDistrict);

  const { data: blocksList = [], isSuccess: blocksLoaded } = useQuery<
    { code: number | string; name: string }[]
  >({
    queryKey: ['subdistricts', distObj?.code, selectedDistrict],
    queryFn: async () => {
      if (distObj?.code === undefined) {
        return [];
      }
      try {
        const data = await dataService.getLocationBlocks(baseUrl, distObj.code);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Failed to fetch subdistricts', error);
        return [];
      }
    },
    enabled: !!selectedDistrict && selectedDistrict !== otherOption,
    staleTime: Infinity,
  });

  const blockOptions = !selectedDistrict
    ? []
    : selectedDistrict === otherOption
      ? [otherOption]
      : [...blocksList.map((b) => b.name), otherOption];

  const blockObj = blocksList.find((b) => b.name === selectedBlock);

  const { data: villagesList = [], isSuccess: villagesLoaded } = useQuery<
    { code: number | string; name: string }[]
  >({
    queryKey: ['villages', blockObj?.code, selectedBlock],
    queryFn: async () => {
      if (blockObj?.code === undefined) {
        return [];
      }
      try {
        const data = await dataService.getLocationVillages(baseUrl, blockObj.code);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error('Failed to fetch villages', error);
        return [];
      }
    },
    enabled: !!selectedBlock && selectedBlock !== otherOption,
    staleTime: Infinity,
  });

  const villageOptions = !selectedBlock
    ? []
    : selectedBlock === otherOption
      ? [otherOption]
      : [...villagesList.map((v) => v.name), otherOption];

  const { data: kvksList = [], isSuccess: kvksLoaded } = useQuery<
    { code: number | string; name: string }[]
  >({
    queryKey: ['kvks', distObj?.code, selectedDistrict],
    queryFn: async () => {
      if (distObj?.code === undefined) {
        return [];
      }
      try {
        const data = await dataService.getLocationKvks(baseUrl, distObj.code);
        return Array.isArray(data)
          ? data.map((k) => ({
              code: k.kvkId,
              name: k.kvkAddress ? `${k.kvkName}, ${k.kvkAddress}` : k.kvkName,
            }))
          : [];
      } catch (error) {
        console.error('Failed to fetch KVKs', error);
        return [];
      }
    },
    enabled: !!selectedDistrict && distObj?.code !== undefined,
    staleTime: Infinity,
  });

  const kvkOptions = useMemo(() => {
    if (!selectedDistrict) {
      return [];
    }
    if (selectedDistrict === otherOption) {
      return [otherOption];
    }
    return [...kvksList.map((k) => k.name), otherOption];
  }, [selectedDistrict, kvksList, otherOption]);

  // Levels whose option list loaded empty are hidden and optional. An empty block list also hides village and KVK.
  const blockListEmpty = blocksLoaded && blocksList.length === 0;
  const hiddenLocationFields = new Set<string>();
  if (blockListEmpty) {
    ['blockName', 'villageName', 'nearestKVK'].forEach((f) => hiddenLocationFields.add(f));
  }
  if (villagesLoaded && villagesList.length === 0) {
    hiddenLocationFields.add('villageName');
  }
  if (kvksLoaded && kvksList.length === 0) {
    hiddenLocationFields.add('nearestKVK');
  }
  const effectiveMissingFields = serverMissingFields.filter(
    (field) => !hiddenLocationFields.has(field),
  );

  const handleStateChange = (val: string) => {
    setValue('state', val, { shouldValidate: true });
    if (val !== otherOption) {
      setValue('customState' as any, '', { shouldValidate: false });
    }
    setValue('district', '', { shouldValidate: false });
    setValue('customDistrict', '', { shouldValidate: false });
    setValue('blockName' as any, '', { shouldValidate: false });
    setValue('customBlock' as any, '', { shouldValidate: false });
    setValue('villageName' as any, '', { shouldValidate: false });
    setValue('customVillage' as any, '', { shouldValidate: false });
    setValue('nearestKVK' as any, '', { shouldValidate: false });
    setValue('customKVK' as any, '', { shouldValidate: false });
  };

  const handleDistrictChange = (val: string) => {
    setValue('district', val, { shouldValidate: true });
    if (val !== otherOption) {
      setValue('customDistrict', '', { shouldValidate: false });
    }
    setValue('blockName' as any, '', { shouldValidate: false });
    setValue('customBlock' as any, '', { shouldValidate: false });
    setValue('villageName' as any, '', { shouldValidate: false });
    setValue('customVillage' as any, '', { shouldValidate: false });
    setValue('nearestKVK' as any, '', { shouldValidate: false });
    setValue('customKVK' as any, '', { shouldValidate: false });
  };

  const handleBlockChange = (val: string) => {
    setValue('blockName' as any, val, { shouldValidate: true });
    if (val !== otherOption) {
      setValue('customBlock' as any, '', { shouldValidate: false });
    }
    setValue('villageName' as any, '', { shouldValidate: false });
    setValue('customVillage' as any, '', { shouldValidate: false });
  };

  const handleVillageChange = (val: string) => {
    setValue('villageName' as any, val, { shouldValidate: true });
    if (val !== otherOption) {
      setValue('customVillage' as any, '', { shouldValidate: false });
    }
  };

  const handleKVKChange = (val: string) => {
    setValue('nearestKVK' as any, val, { shouldValidate: true });
    if (val !== otherOption) {
      setValue('customKVK' as any, '', { shouldValidate: false });
    }
  };

  const { isLocating, locationError, getLocation } = useGeolocation({
    onSuccess: (latitude, longitude) => {
      setValue('location.latitude', latitude, { shouldValidate: true });
      setValue('location.longitude', longitude, { shouldValidate: true });
    },
  });

  const saveMutation = useSaveFarmerProfileMutation({
    onSuccess: () => {
      setSubmitError('');
      onComplete();
    },
    onError: (error) => {
      console.error('Mutation error:', error);
      setSubmitError(localize('com_farmer_error_save_profile'));
    },
  });

  const onFormError = (formErrors: any) => {
    console.error('Form validation failed:', formErrors);
  };

  const onSubmit = (data: FarmerLocationForm) => {
    const profilePayload: Partial<IFarmerProfile> = {};

    effectiveMissingFields.forEach((field) => {
      if (field === 'location' && data.location?.latitude && data.location?.longitude) {
        profilePayload.location = {
          latitude: Number(data.location.latitude),
          longitude: Number(data.location.longitude),
        };
      } else if (['landhold', 'age', 'yearsOfExperience', 'numberOfSmartphones'].includes(field)) {
        if (data[field as keyof FarmerLocationForm]) {
          profilePayload[field as keyof IFarmerProfile] = Number(
            data[field as keyof FarmerLocationForm],
          ) as any;
        }
      } else if (['awarenessOfKCC', 'usesAgriApps'].includes(field)) {
        if (data[field as keyof FarmerLocationForm]) {
          profilePayload[field as keyof IFarmerProfile] = (data[
            field as keyof FarmerLocationForm
          ] === 'yes') as any;
        }
      } else if (CUSTOM_FIELD_MAP[field]) {
        // state / district / blockName / villageName / nearestKVK: resolve to the typed
        // fallback when "Other" was chosen, otherwise use the selected option as-is.
        const rawValue = data[field as keyof FarmerLocationForm];
        const customValue = data[CUSTOM_FIELD_MAP[field].customField as keyof FarmerLocationForm];
        profilePayload[field as keyof IFarmerProfile] = (
          rawValue === otherOption ? customValue : rawValue
        ) as any;
      } else {
        if (data[field as keyof FarmerLocationForm]) {
          profilePayload[field as keyof IFarmerProfile] = data[
            field as keyof FarmerLocationForm
          ] as any;
        }
      }
    });

    saveMutation.mutate(profilePayload);
  };

  const fieldClass = 'mb-4';
  const inputClass =
    'mt-1.5 block h-12 w-full rounded-xl border border-border-medium bg-transparent px-3.5 text-base text-text-primary placeholder-text-secondary transition-colors focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600';
  const integerRegex = /^\d+$/;
  const decimalRegex = /^\d+(\.\d+)?$/;

  const isLocationMissing = effectiveMissingFields.includes('location');
  const otherMissingFields = effectiveMissingFields.filter((f) => f !== 'location');
  const shouldShowCloseButton = isLocationMissing && otherMissingFields.length === 0;
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen && !shouldShowCloseButton) {
      return;
    }
    onOpenChange(isOpen);
  };

  const fieldConfig: Record<
    string,
    {
      label: string;
      type: string;
      placeholder?: string;
      options?: string[];
      selectPlaceholder?: string;
      disabled?: boolean;
    }
  > = {
    farmerName: {
      label: localize('com_farmer_label_farmer_name'),
      type: 'text',
      placeholder: localize('com_farmer_placeholder_full_name'),
    },
    age: {
      label: localize('com_farmer_label_age'),
      type: 'number',
      placeholder: localize('com_farmer_placeholder_age'),
    },
    gender: {
      label: localize('com_farmer_label_gender'),
      type: 'searchable-select',
      options: [
        localize('com_farmer_option_male'),
        localize('com_farmer_option_female'),
        localize('com_farmer_option_other'),
      ],
      selectPlaceholder: localize('com_farmer_placeholder_select_gender'),
    },
    state: {
      label: localize('com_farmer_label_state'),
      type: 'searchable-select',
      options: stateOptions,
      selectPlaceholder: localize('com_farmer_placeholder_select_state'),
    },
    district: {
      label: localize('com_farmer_label_district'),
      type: 'searchable-select',
      options: districtOptions,
      selectPlaceholder: selectedState
        ? localize('com_farmer_placeholder_select_district')
        : localize('com_farmer_placeholder_select_state_first'),
    },
    villageName: {
      label: localize('com_farmer_label_village_name'),
      type: 'searchable-select',
      options: villageOptions,
      selectPlaceholder: selectedBlock
        ? localize('com_farmer_placeholder_select_village')
        : localize('com_farmer_placeholder_select_block_first'),
    },
    blockName: {
      label: localize('com_farmer_label_block_name'),
      type: 'searchable-select',
      options: blockOptions,
      selectPlaceholder: selectedDistrict
        ? localize('com_farmer_placeholder_select_block')
        : localize('com_farmer_placeholder_select_district_first'),
    },
    phoneNo: {
      label: localize('com_farmer_label_phone_number'),
      type: 'text',
      placeholder: localize('com_farmer_placeholder_phone_number'),
    },
    languagePreference: {
      label: localize('com_nav_language'),
      type: 'searchable-select',
      options: INDIAN_LANGUAGES,
      selectPlaceholder: localize('com_ui_select'),
    },
    yearsOfExperience: {
      label: localize('com_farmer_label_years_experience_short'),
      type: 'number',
      placeholder: localize('com_farmer_placeholder_years'),
    },
    highestEducatedPerson: {
      label: localize('com_farmer_label_highest_educated'),
      type: 'searchable-select',
      options: [
        localize('com_farmer_option_under_graduate'),
        localize('com_farmer_option_graduate'),
        localize('com_farmer_option_post_graduate'),
      ],
      selectPlaceholder: localize('com_farmer_placeholder_select_education_level'),
    },
    numberOfSmartphones: {
      label: localize('com_farmer_label_smartphone_count_short'),
      type: 'number',
      placeholder: localize('com_farmer_placeholder_smartphone_count'),
    },
    primaryCrop: {
      label: localize('com_farmer_label_primary_crop'),
      type: 'searchable-multi-select',
      options: CROPS,
      selectPlaceholder: localize('com_ui_select_options'),
    },
    secondaryCrop: {
      label: localize('com_farmer_label_secondary_crop'),
      type: 'searchable-multi-select',
      options: CROPS,
      selectPlaceholder: localize('com_ui_select_options'),
    },
    landhold: {
      label: localize('com_farmer_label_landholding'),
      type: 'text',
      placeholder: localize('com_farmer_placeholder_landholding'),
    },
    awarenessOfKCC: { label: localize('com_farmer_label_awareness_kcc'), type: 'radio' },
    usesAgriApps: { label: localize('com_farmer_label_usage_agri_apps'), type: 'radio' },
    nearestKVK: {
      label: localize('com_farmer_label_nearest_kvk'),
      type: 'searchable-select',
      options: kvkOptions,
      disabled: !selectedDistrict,
      selectPlaceholder: !selectedDistrict
        ? localize('com_farmer_placeholder_select_district_first')
        : localize('com_farmer_placeholder_select_nearest_kvk'),
    },
  };

  const getValidationRules = (field: string, label: string) => {
    if (field === 'phoneNo') {
      return {
        required: localize('com_farmer_validation_required_generic', { 0: label }),
        pattern: {
          // 10 digits total, and the first digit must be 6, 7, 8, or 9
          // (standard Indian mobile number format).
          value: /^[6-9]\d{9}$/,
          message: localize('com_farmer_validation_phone_invalid'),
        },
      };
    }

    if (field === 'age') {
      return {
        required: localize('com_farmer_validation_required_generic', { 0: label }),
        validate: (value: string) => {
          const normalized = String(value ?? '').trim();
          if (!integerRegex.test(normalized)) {
            return localize('com_farmer_validation_age_integer');
          }
          const numeric = Number(normalized);
          if (numeric < 16 || numeric > 100) {
            return localize('com_farmer_validation_age_range');
          }
          return true;
        },
      };
    }

    if (field === 'yearsOfExperience') {
      return {
        required: localize('com_farmer_validation_required_generic', { 0: label }),
        validate: (value: string) => {
          const normalized = String(value ?? '').trim();
          if (!integerRegex.test(normalized)) {
            return localize('com_farmer_validation_experience_integer');
          }
          const numeric = Number(normalized);
          if (numeric < 0 || numeric > 70) {
            return localize('com_farmer_validation_experience_range');
          }
          return true;
        },
      };
    }

    if (field === 'numberOfSmartphones') {
      return {
        required: localize('com_farmer_validation_required_generic', { 0: label }),
        validate: (value: string) => {
          const normalized = String(value ?? '').trim();
          if (!integerRegex.test(normalized)) {
            return localize('com_farmer_validation_smartphones_integer');
          }
          const numeric = Number(normalized);
          if (numeric < 0 || numeric > 20) {
            return localize('com_farmer_validation_smartphones_range');
          }
          return true;
        },
      };
    }

    if (field === 'landhold') {
      return {
        required: localize('com_farmer_validation_required_generic', { 0: label }),
        validate: (value: string) => {
          const normalized = String(value ?? '').trim();
          return (
            decimalRegex.test(normalized) || localize('com_farmer_validation_landholding_valid')
          );
        },
      };
    }

    return { required: localize('com_farmer_validation_required_generic', { 0: label }) };
  };

  const getFieldLabel = (field: string) => {
    if (field === 'location') {
      return localize('com_farmer_label_current_location');
    }
    return fieldConfig[field]?.label ?? field;
  };

  const missingOrInvalidFields = effectiveMissingFields.flatMap((field) => {
    if (field === 'location') {
      const hasLocation =
        !!watch('location.latitude' as any) && !!watch('location.longitude' as any);
      return hasLocation ? [] : [getFieldLabel(field)];
    }

    const customConfig = CUSTOM_FIELD_MAP[field];
    if (customConfig && String(watch(field as any) ?? '') === otherOption) {
      const parentMissing = !watch(field as any);
      const customMissing = !String(watch(customConfig.customField as any) ?? '').trim();
      const isInvalid =
        !!errors[field as keyof FarmerLocationForm] ||
        !!errors[customConfig.customField as keyof FarmerLocationForm];
      return parentMissing || customMissing || isInvalid
        ? [getFieldLabel(field), localize(customConfig.labelKey as any)]
        : [];
    }

    const value = watch(field as any);
    const isMissing =
      typeof value === 'string'
        ? value.trim() === ''
        : value === undefined || value === null || value === '';
    const isInvalid = !!errors[field as keyof FarmerLocationForm];
    return isMissing || isInvalid ? [getFieldLabel(field)] : [];
  });

  const uniqueMissingOrInvalidFields = [...new Set(missingOrInvalidFields)];

  const isFormValid = () => {
    return uniqueMissingOrInvalidFields.length === 0;
  };

  const shouldShowDialog = open && ((otherMissingFields?.length ?? 0) > 0 || isLocationMissing);

  return (
    <OGDialog open={shouldShowDialog} onOpenChange={handleOpenChange}>
      <OGDialogContent
        showCloseButton={shouldShowCloseButton}
        onInteractOutside={(e) => {
          if (!shouldShowCloseButton) {
            e.preventDefault();
          }
        }}
        onEscapeKeyDown={(e) => {
          if (!shouldShowCloseButton) {
            e.preventDefault();
          }
        }}
        className="farmer-modal-shell flex w-11/12 max-w-md flex-col overflow-y-auto p-4 sm:w-full sm:p-6"
      >
        <OGDialogHeader>
          <OGDialogTitle className="text-base font-bold text-text-primary sm:text-lg">
            {localize('com_farmer_complete_profile_title')}
          </OGDialogTitle>
        </OGDialogHeader>

        <form onSubmit={handleSubmit(onSubmit, onFormError)} className="mt-4 flex flex-col">
          <p className="mb-4 rounded-lg border border-border-light bg-surface-secondary p-3 text-sm text-text-secondary">
            {localize('com_farmer_complete_profile_helper')}
          </p>

          {otherMissingFields.length > 0 && (
            <div className="mb-4 rounded-xl border border-border-light bg-surface-secondary p-4 sm:p-5">
              {otherMissingFields.map((field) => {
                const config = fieldConfig[field];
                if (!config) return null;
                if (config.type === 'searchable-select') {
                  return (
                    <div key={field} className={fieldClass}>
                      <Label>{config.label}</Label>
                      <Controller
                        name={field as any}
                        control={control}
                        rules={{
                          required: localize('com_farmer_validation_required_generic', {
                            0: config.label,
                          }),
                        }}
                        render={({ field: controllerField }) => (
                          <SearchableSelect
                            options={field === 'district' ? districtOptions : config.options || []}
                            value={controllerField.value ?? ''}
                            onChange={
                              field === 'state'
                                ? handleStateChange
                                : field === 'district'
                                  ? handleDistrictChange
                                  : field === 'blockName'
                                    ? handleBlockChange
                                    : field === 'villageName'
                                      ? handleVillageChange
                                      : field === 'nearestKVK'
                                        ? handleKVKChange
                                        : controllerField.onChange
                            }
                            placeholder={
                              config.selectPlaceholder ??
                              `${localize('com_ui_select')} ${config.label}`
                            }
                            disabled={
                              (field === 'district' && !selectedState) ||
                              (field === 'blockName' && !selectedDistrict) ||
                              (field === 'villageName' && !selectedBlock) ||
                              (field === 'nearestKVK' && !selectedDistrict)
                            }
                            onOpen={field === 'state' ? triggerStatesQuery : undefined}
                          />
                        )}
                      />
                      {errors[field as keyof FarmerLocationForm] && (
                        <p className="mt-1 text-xs text-red-500">
                          {(errors[field as keyof FarmerLocationForm] as any)?.message}
                        </p>
                      )}
                      {/* "Other" fallback — a free-text field for state/district/block/village/KVK
                      when the chosen location isn't in the fetched list. */}
                      {CUSTOM_FIELD_MAP[field] && watch(field as any) === otherOption && (
                        <div className="mt-4">
                          <Label htmlFor={CUSTOM_FIELD_MAP[field].customField}>
                            {localize(CUSTOM_FIELD_MAP[field].labelKey as any)}
                          </Label>
                          <Input
                            id={CUSTOM_FIELD_MAP[field].customField}
                            placeholder={localize(CUSTOM_FIELD_MAP[field].placeholderKey as any)}
                            className={inputClass}
                            {...register(CUSTOM_FIELD_MAP[field].customField as any, {
                              required: localize(CUSTOM_FIELD_MAP[field].validationKey as any),
                            })}
                          />
                          {errors[
                            CUSTOM_FIELD_MAP[field].customField as keyof FarmerLocationForm
                          ] && (
                            <p className="mt-1 text-xs text-red-500">
                              {
                                (
                                  errors[
                                    CUSTOM_FIELD_MAP[field].customField as keyof FarmerLocationForm
                                  ] as any
                                )?.message
                              }
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                if (config.type === 'radio') {
                  return (
                    <div key={field} className={fieldClass}>
                      <Label>{config.label}</Label>
                      <div className="mt-2 flex gap-6">
                        {['yes', 'no'].map((val) => (
                          <label
                            key={val}
                            className="flex cursor-pointer items-center gap-2 text-sm text-text-primary"
                          >
                            <input
                              type="radio"
                              value={val}
                              className="accent-green-600"
                              {...register(field as any, {
                                required: localize('com_farmer_validation_field_required'),
                              })}
                            />
                            {val === 'yes' ? localize('com_ui_yes') : localize('com_ui_no')}
                          </label>
                        ))}
                      </div>
                      {errors[field as keyof FarmerLocationForm] && (
                        <p className="mt-1 text-xs text-red-500">
                          {(errors[field as keyof FarmerLocationForm] as any)?.message}
                        </p>
                      )}
                    </div>
                  );
                }

                if (config.type === 'searchable-multi-select') {
                  return (
                    <div key={field} className={fieldClass}>
                      <Label>{config.label}</Label>
                      <Controller
                        name={field as any}
                        control={control}
                        rules={{
                          required: localize('com_farmer_validation_required_generic', {
                            0: config.label,
                          }),
                        }}
                        render={({ field: controllerField }) => {
                          const selectedValues = String(controllerField.value ?? '')
                            .split(',')
                            .map((v) => v.trim())
                            .filter(Boolean);

                          return (
                            <>
                              <SearchableMultiSelect
                                options={config.options || []}
                                value={selectedValues}
                                onChange={(selected) =>
                                  controllerField.onChange(selected.join(', '))
                                }
                                placeholder={
                                  config.selectPlaceholder ?? localize('com_ui_select_options')
                                }
                              />
                              {selectedValues.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {selectedValues.map((crop) => (
                                    <span
                                      key={crop}
                                      className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300"
                                    >
                                      {crop}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          controllerField.onChange(
                                            selectedValues
                                              .filter((value) => value !== crop)
                                              .join(', '),
                                          )
                                        }
                                        className="rounded-full p-0.5 text-green-800 hover:bg-green-200 dark:text-green-300 dark:hover:bg-green-800/40"
                                        aria-label={`Remove ${crop}`}
                                      >
                                        x
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </>
                          );
                        }}
                      />
                      {errors[field as keyof FarmerLocationForm] && (
                        <p className="mt-1 text-xs text-red-500">
                          {(errors[field as keyof FarmerLocationForm] as any)?.message}
                        </p>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={field} className={fieldClass}>
                    <Label htmlFor={field}>{config.label}</Label>
                    <Input
                      id={field}
                      type={field === 'phoneNo' ? 'tel' : config.type}
                      inputMode={
                        field === 'phoneNo'
                          ? 'numeric'
                          : field === 'landhold'
                            ? 'decimal'
                            : undefined
                      }
                      maxLength={field === 'phoneNo' ? 10 : undefined}
                      min={
                        field === 'age'
                          ? 16
                          : field === 'yearsOfExperience'
                            ? 0
                            : field === 'numberOfSmartphones'
                              ? 0
                              : undefined
                      }
                      max={
                        field === 'age'
                          ? 100
                          : field === 'yearsOfExperience'
                            ? 70
                            : field === 'numberOfSmartphones'
                              ? 20
                              : undefined
                      }
                      step={
                        field === 'age' ||
                        field === 'yearsOfExperience' ||
                        field === 'numberOfSmartphones'
                          ? 1
                          : undefined
                      }
                      placeholder={config.placeholder}
                      className={inputClass}
                      {...register(field as any, getValidationRules(field, config.label))}
                    />
                    {errors[field as keyof FarmerLocationForm] && (
                      <p className="mt-1 text-xs text-red-500">
                        {(errors[field as keyof FarmerLocationForm] as any)?.message}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {isLocationMissing && (
            <>
              <input type="hidden" {...register('location.latitude')} />
              <input type="hidden" {...register('location.longitude')} />
              <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-900/10">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg
                      className="h-5 w-5 text-blue-400 dark:text-blue-500"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-blue-800 dark:text-blue-300">
                      {localize('com_farmer_label_important')}
                    </h3>
                    <div className="mt-2 text-sm text-blue-700 dark:text-blue-400">
                      <p>{localize('com_farmer_helper_location_capture')}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className={fieldClass}>
                <Label>{localize('com_farmer_label_current_location')}</Label>
                <div className="mt-2 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={getLocation}
                    disabled={isLocating}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border-heavy bg-surface-secondary px-4 py-2 text-sm font-medium text-text-primary hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-fit"
                  >
                    {isLocating
                      ? localize('com_farmer_button_locating')
                      : localize('com_farmer_button_get_location')}
                  </button>
                  {watch('location.latitude') && watch('location.longitude') && (
                    <span className="text-sm font-medium text-green-600 dark:text-green-500">
                      {localize('com_farmer_location_captured_success')}
                    </span>
                  )}
                  {locationError && <span className="text-sm text-red-500">{locationError}</span>}
                </div>
              </div>
            </>
          )}

          {submitError && <div className="mt-2 text-sm text-red-500">{submitError}</div>}

          <div className="mt-4 flex flex-col gap-2 border-t border-border-light pt-4 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="submit"
              disabled={saveMutation.isLoading || !isFormValid()}
              className="inline-flex w-full items-center justify-center rounded-lg bg-surface-submit px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {saveMutation.isLoading ? `${localize('com_ui_save')}...` : localize('com_ui_save')}
            </button>
          </div>
        </form>
      </OGDialogContent>
    </OGDialog>
  );
};

export default FarmerLocationModal;
