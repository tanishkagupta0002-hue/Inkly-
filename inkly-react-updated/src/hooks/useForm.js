import { useState } from 'react';

// Controlled-form hook.
// validate(values) returns { fieldName: message }. onSubmit(values) runs only when it is empty.
// options.resetOnSuccess (default true) clears the form after a successful submit.
export default function useForm(initialValues, validate, onSubmit, options = {}) {
  const { resetOnSuccess = true } = options;
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      const { [name]: _cleared, ...rest } = prev;
      return rest;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const found = validate ? validate(values) : {};
    setErrors(found);
    if (Object.keys(found).length === 0) {
      onSubmit(values);
      if (resetOnSuccess) setValues(initialValues);
    }
  }

  // setValues is returned so other code (like loading an existing draft) can fill the form.
  return { values, errors, setValues, handleChange, handleSubmit };
}
