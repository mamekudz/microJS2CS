#ifndef MU_NATIVE_H
#define MU_NATIVE_H
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
/* ABI 1. Synchronous, thread-local; all calls of a transaction on one OS thread. */
uint32_t mu_native_abi(void);
void mu_native_begin(void);
uint32_t mu_native_append(uint32_t unit);
/* Buffers remain caller-owned; pointers are valid/aligned for the stated count.
   No pointer is retained. append returns 1/0; copy returns copied units or 0. */
uint32_t mu_native_append_units(const uint16_t *data, uint32_t length);
uint32_t mu_native_copy_output(uint16_t *data, uint32_t capacity);
uint32_t mu_native_run(void);
uint32_t mu_native_unit(uint32_t index);
#ifdef __cplusplus
}
#endif
#endif
