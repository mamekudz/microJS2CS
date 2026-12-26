#pragma once
#include <cmath>
#include <initializer_list>
#include <cstdint>
#include <limits>
#include <stdexcept>
#include <string>
#include <vector>
#include <map>
#include <memory>
#include <utility>
#include <cstddef>

namespace mu_js {
    // Handles are passed by value. Copies share storage; assignment rebinds
    // only the handle. Nested handles retain their storage across outer growth.
    struct array_tag {};
    struct list_tag {};
    template<class T, class Tag> class sequence {
        using storage_type = std::vector<T>;
        std::shared_ptr<storage_type> storage;
        storage_type& require() const {
            if (!storage) throw std::runtime_error("Null collection access");
            return *storage;
        }
    public:
        sequence() = default;
        sequence(std::nullptr_t) noexcept {}
        sequence(std::initializer_list<T> values) : storage(std::make_shared<storage_type>(values)) {}
        explicit sequence(std::size_t count) : storage(std::make_shared<storage_type>(count)) {}
        static sequence from(std::initializer_list<T> values) { return sequence(values); }
        typename storage_type::reference operator[](std::size_t index) const { return require().at(index); }
        std::size_t size() const { return require().size(); }
        void push_back(T value) const { require().push_back(std::move(value)); }
        void clear() const { require().clear(); }
        auto begin() const { return require().begin(); }
        auto end() const { return require().end(); }
        explicit operator bool() const noexcept { return bool(storage); }
        friend bool operator==(const sequence& a, const sequence& b) noexcept { return a.storage == b.storage; }
        friend bool operator!=(const sequence& a, const sequence& b) noexcept { return !(a == b); }
    };
    template<class T> using array = sequence<T, array_tag>;
    template<class T> using list = sequence<T, list_tag>;

    template<class K, class V> class dictionary {
        using storage_type = std::map<K, V>;
        std::shared_ptr<storage_type> storage;
        storage_type& require() const {
            if (!storage) throw std::runtime_error("Null collection access");
            return *storage;
        }
    public:
        dictionary() = default;
        dictionary(std::nullptr_t) noexcept {}
        dictionary(std::initializer_list<typename storage_type::value_type> values) : storage(std::make_shared<storage_type>(values)) {}
        static dictionary from(std::initializer_list<typename storage_type::value_type> values) { return dictionary(values); }
        V& operator[](const K& key) const { return require()[key]; }
        bool contains(const K& key) const { return require().contains(key); }
        std::size_t size() const { return require().size(); }
        void clear() const { require().clear(); }
        std::size_t erase(const K& key) const { return require().erase(key); }
        auto begin() const { return require().begin(); }
        auto end() const { return require().end(); }
        explicit operator bool() const noexcept { return bool(storage); }
        friend bool operator==(const dictionary& a, const dictionary& b) noexcept { return a.storage == b.storage; }
        friend bool operator!=(const dictionary& a, const dictionary& b) noexcept { return !(a == b); }
    };

    inline std::int32_t to_int32(double value) {
        // The range check excludes NaN/infinity and makes the int64 cast safe.
        // C++20 integer narrowing is modulo 2^32; the first cast truncates toward zero.
        if (value > -9007199254740992.0 && value < 9007199254740992.0)
            return static_cast<std::int32_t>(static_cast<std::int64_t>(value));
        if (!std::isfinite(value) || value == 0.0) return 0;
        double integer = std::fmod(std::trunc(value), 4294967296.0);
        if (integer < 0.0) integer += 4294967296.0;
        if (integer >= 2147483648.0) integer -= 4294967296.0;
        return static_cast<std::int32_t>(integer);
    }
    inline std::int32_t checked_int32(double value) {
        if (!std::isfinite(value) || value < -2147483648.0 || value > 2147483647.0 || std::trunc(value) != value) throw std::range_error("Annotated int requires an exact int32 value");
        return static_cast<std::int32_t>(value);
    }
    inline double unsigned_shift(std::initializer_list<double> values) {
        auto it = values.begin();
        const auto left = static_cast<std::uint32_t>(to_int32(*it++));
        const auto right = static_cast<std::uint32_t>(to_int32(*it));
        return static_cast<double>(left >> (right & 31));
    }
    inline double sign(double value) {
        return std::isnan(value) || value == 0.0 ? value : value < 0.0 ? -1.0 : 1.0;
    }
    inline double max(std::initializer_list<double> values) {
        double result = -std::numeric_limits<double>::infinity();
        for (double value : values) {
            if (std::isnan(value)) return value;
            if (value > result || (value == 0.0 && result == 0.0 && !std::signbit(value))) result = value;
        }
        return result;
    }
    inline double min(std::initializer_list<double> values) {
        double result = std::numeric_limits<double>::infinity();
        for (double value : values) {
            if (std::isnan(value)) return value;
            if (value < result || (value == 0.0 && result == 0.0 && std::signbit(value))) result = value;
        }
        return result;
    }
    // JavaScript ties go towards positive infinity; preserve negative zero.
    inline double round(double value) {
        if (!std::isfinite(value) || value == 0.0 || std::abs(value) >= 4503599627370496.0) return value;
        if (value >= -0.5 && value < 0.0) return -0.0;
        const double lower = std::floor(value);
        return value - lower < 0.5 ? lower : lower + 1.0;
    }

    template<class Container> std::int32_t length(const Container& value) {
        if (value.size() > static_cast<std::size_t>(std::numeric_limits<std::int32_t>::max())) throw std::length_error("Annotated int length overflow");
        return static_cast<std::int32_t>(value.size());
    }

    template<class T> std::int32_t push(std::vector<T>& value, T item) {
        value.push_back(std::move(item));
        return length(value);
    }

    template<class T> std::int32_t index_of(const std::vector<T>& value, const T& item) {
        for (std::size_t i = 0; i < value.size(); ++i) if (value[i] == item) return static_cast<std::int32_t>(i);
        return -1;
    }
}
